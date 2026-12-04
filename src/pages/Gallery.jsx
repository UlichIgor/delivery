import { Button, Card, Container } from "react-bootstrap";
import { FaMapMarkerAlt, FaWhatsapp } from "react-icons/fa";
import { useEffect, useState } from "react";
import { getRestaurantSettings } from "../lib/supabase";

const DEFAULT_PHONE = "+380688744734";

export default function Gallery() {
  const [settings, setSettings] = useState({ phone: DEFAULT_PHONE, city: "Чернігів", delivery_note: "" });

  useEffect(() => {
    getRestaurantSettings()
      .then((value) => { if (value) setSettings(value); })
      .catch((error) => console.error("Не вдалося завантажити налаштування доставки:", error));
  }, []);

  const managerPhone = String(settings.phone || DEFAULT_PHONE).replace(/[^0-9]/g, "");
  const deliveryMessage = encodeURIComponent(
    "Добрий день! Хочу оформити доставку Feast Sushi. Моє місто та адреса: "
  );

  return (
    <Container className="py-5">
      <div className="mx-auto" style={{ maxWidth: 820 }}>
        <h1 className="mb-3">Зона доставки Feast Sushi</h1>
        <p className="lead">
          Приймаємо запити на доставку з будь-якого міста України. Вкажіть місто
          та повну адресу — менеджер перевірить можливість доставки й узгодить
          умови перед підтвердженням замовлення.
        </p>
        <Card className="my-4 shadow-sm">
          <Card.Body className="p-4">
            <h2 className="h4">
              <FaMapMarkerAlt className="me-2" />
              Доставка у будь-яке місто
            </h2>
            <p>
              Географічне обмеження за містом на сайті не встановлюється.
              Можливість доставки, вартість і термін залежать від адреси та
              підтверджуються менеджером індивідуально.
            </p>
            {settings.delivery_note && <p>{settings.delivery_note}</p>}
            <p className="mb-3">
              Після оформлення заявки менеджер зв’яжеться з вами для узгодження
              деталей. Відправлення замовлення вважається підтвердженим лише
              після погодження доставки.
            </p>
            <Button
              as="a"
              href={`https://wa.me/${managerPhone}?text=${deliveryMessage}`}
              target="_blank"
              rel="noopener noreferrer"
              variant="success"
            >
              <FaWhatsapp className="me-2" />
              Узгодити доставку з менеджером
            </Button>
          </Card.Body>
        </Card>
      </div>
    </Container>
  );
}
