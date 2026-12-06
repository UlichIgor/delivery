/* eslint-disable react/prop-types */
import { useEffect, useRef, useState } from "react";
import { Alert, Button, Card, Col, Container, Form, Row, Spinner } from "react-bootstrap";
import { supabase } from "../lib/supabase";

const getQrImageSrc = (value) => {
  if (!value || typeof value !== "string") return "";
  const trimmed = value.trim();
  // Supabase may already return a complete data URI. Do not encode it a second time.
  if (/^data:image\\/(svg\\+xml|png);/i.test(trimmed)) return trimmed;
  if (trimmed.startsWith("<svg")) {
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(trimmed)}`;
  }
  // Handle an SVG payload returned without the outer data-URI prefix.
  if (trimmed.includes("<svg")) {
    const svg = trimmed.slice(trimmed.indexOf("<svg"));
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  }
  return "";
};

export default function AuthMFA({ onVerified, title = "Двофакторний захист Feast Sushi", description = "Підтвердіть вхід одноразовим кодом із застосунку-автентифікатора." }) {
  const onVerifiedRef = useRef(onVerified);
  useEffect(() => { onVerifiedRef.current = onVerified; }, [onVerified]);
  const [step, setStep] = useState("loading");
  const [factorId, setFactorId] = useState("");
  const [challengeId, setChallengeId] = useState("");
  const [qrCode, setQrCode] = useState("");
  const [secret, setSecret] = useState("");
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const prepare = async () => {
      setStep("loading");
      setError("");
      try {
        const [{ data: aal, error: aalError }, { data: factors, error: factorsError }] = await Promise.all([
          supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
          supabase.auth.mfa.listFactors(),
        ]);
        if (aalError) throw aalError;
        if (factorsError) throw factorsError;
        if (!active) return;

        if (aal?.currentLevel === "aal2" && aal?.nextLevel === "aal2") {
          onVerifiedRef.current();
          return;
        }

        const verified = (factors?.totp || []).find((factor) => factor.status === "verified");
        let selectedFactorId = verified?.id || "";

        if (!selectedFactorId) {
          for (const pending of (factors?.totp || []).filter((factor) => factor.status !== "verified")) {
            const { error: removeError } = await supabase.auth.mfa.unenroll({ factorId: pending.id });
            if (removeError) throw removeError;
          }
          // Supabase requires a unique friendly name for each factor.
          // A previous/partially-created factor may still reserve the default name.
          let enrolled;
          let enrollError;
          const names = [
            "Feast Sushi authenticator",
            `Feast Sushi authenticator ${Date.now()}`,
            `Feast Sushi 2FA ${Date.now()}`,
          ];
          for (const friendlyName of names) {
            const result = await supabase.auth.mfa.enroll({
              factorType: "totp",
              friendlyName,
            });
            enrolled = result.data;
            enrollError = result.error;
            if (!enrollError) break;
            if (!/friendly name.*already exists|already exists.*friendly name/i.test(enrollError.message || "")) {
              throw enrollError;
            }
          }
          if (enrollError) {
            throw new Error("Уже існує автентифікатор Feast Sushi. Оновіть сторінку або зверніться до адміністратора для перевірки налаштування 2FA.");
          }
          selectedFactorId = enrolled.id;
          if (active) {
            setQrCode(enrolled.totp?.qr_code || "");
            setSecret(enrolled.totp?.secret || "");
          }
        }

        const { data: challenge, error: challengeError } = await supabase.auth.mfa.challenge({ factorId: selectedFactorId });
        if (challengeError) throw challengeError;
        if (!active) return;
        setFactorId(selectedFactorId);
        setChallengeId(challenge.id);
        setStep(verified ? "challenge" : "enroll");
      } catch (e) {
        if (active) {
          const message = e.message || "";
          setError(/friendly name.*already exists|already exists.*friendly name/i.test(message)
            ? "Автентифікатор Feast Sushi уже зареєстрований. Оновіть сторінку; якщо помилка повториться, адміністратору потрібно перевірити наявні фактори 2FA."
            : message || "Не вдалося підготувати двофакторну авторизацію.");
          setStep("error");
        }
      }
    };
    prepare();
    return () => { active = false; };
  }, []);

  const verify = async (event) => {
    event.preventDefault();
    if (!/^\d{6,8}$/.test(code.trim())) {
      setError("Введіть актуальний код із 6–8 цифр.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const { error: verifyError } = await supabase.auth.mfa.verify({
        factorId,
        challengeId,
        code: code.trim(),
      });
      if (verifyError) throw verifyError;
      const { data: aal, error: aalError } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (aalError) throw aalError;
      if (aal?.currentLevel !== "aal2") throw new Error("Другий фактор ще не підтверджено. Спробуйте ще раз.");
      onVerifiedRef.current();
    } catch (e) {
      setError(e.message || "Неправильний або прострочений код.");
      setCode("");
      try {
        const { data: challenge, error: challengeError } = await supabase.auth.mfa.challenge({ factorId });
        if (challengeError) throw challengeError;
        setChallengeId(challenge.id);
      } catch (challengeError) {
        setError(challengeError.message || e.message);
      }
    } finally {
      setLoading(false);
    }
  };

  const signOut = async () => {
    await supabase.auth.signOut();
  };

  return (
    <Container className="py-5">
      <Row className="justify-content-center">
        <Col xs={12} md={8} lg={6}>
          <Card className="shadow-sm">
            <Card.Body className="p-4 p-md-5">
              <div className="text-center mb-3"><span className="fs-1" aria-hidden="true">🔐</span></div>
              <h1 className="h3 text-center mb-2">{title}</h1>
              <p className="text-muted text-center">{description}</p>
              {step === "loading" && <div className="text-center py-4"><Spinner animation="border" /><p className="mt-2 mb-0">Перевіряємо захист облікового запису…</p></div>}
              {step === "error" && <Alert variant="danger">{error}</Alert>}
              {(step === "enroll" || step === "challenge") && (
                <>
                  {step === "enroll" ? (
                    <>
                      <Alert variant="info">Це перше налаштування 2FA. Відскануйте QR-код у Google Authenticator, Microsoft Authenticator або 1Password. Після цього введіть код із застосунку.</Alert>
                      {getQrImageSrc(qrCode) ? <div className="text-center my-3"><img alt="QR-код для двофакторної авторизації" src={getQrImageSrc(qrCode)} onError={(event) => { event.currentTarget.style.display = "none"; }} style={{ display: "inline-block", width: "min(260px, 100%)", height: "auto", minHeight: 180, objectFit: "contain", background: "#fff", padding: 14, borderRadius: 10, border: "1px solid #ddd" }} /></div> : <Alert variant="warning">QR-код не вдалося відобразити. Скористайтеся ключем нижче для ручного додавання Feast Sushi до застосунку автентифікації.</Alert>}
                      {secret && <Form.Group className="mb-3"><Form.Label>Ключ для ручного введення</Form.Label><Form.Control readOnly value={secret} onFocus={(e) => e.target.select()} /><Form.Text muted>Не передавайте цей ключ іншим людям.</Form.Text></Form.Group>}
                    </>
                  ) : (
                    <Alert variant="success">Двофакторний захист уже підключено. Введіть поточний код із застосунку.</Alert>
                  )}
                  <Form onSubmit={verify}>
                    <Form.Group className="mb-3">
                      <Form.Label>Код автентифікатора</Form.Label>
                      <Form.Control autoFocus inputMode="numeric" autoComplete="one-time-code" maxLength={8} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 8))} placeholder="123456" required />
                    </Form.Group>
                    {error && <Alert variant="danger">{error}</Alert>}
                    <Button type="submit" variant="dark" className="w-100" disabled={loading || code.trim().length < 6}>{loading ? "Перевіряємо…" : step === "enroll" ? "Увімкнути 2FA та продовжити" : "Підтвердити вхід"}</Button>
                  </Form>
                </>
              )}
              {step === "error" && <Button variant="dark" className="w-100 mt-2" onClick={() => window.location.reload()}>Спробувати ще раз</Button>}
              <Button variant="link" className="w-100 mt-3" onClick={signOut}>Вийти з облікового запису</Button>
            </Card.Body>
          </Card>
        </Col>
      </Row>
    </Container>
  );
}
