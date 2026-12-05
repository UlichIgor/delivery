import { useCallback, useEffect, useMemo, useState } from "react";
import { Alert, Badge, Button, Card, Col, Container, Form, Modal, Nav, Row, Spinner, Table } from "react-bootstrap";
import { supabase, getAdminOrders, updateAdminOrderStatus, deleteAdminOrder } from "../lib/supabase";
import AuthMFA from "../components/AuthMFA";

const STATUSES = { new: "Нове", confirmed: "Підтверджено", preparing: "Готується", delivering: "Доставляється", completed: "Виконано", cancelled: "Скасовано" };
const VARIANTS = { new: "warning", confirmed: "info", preparing: "primary", delivering: "secondary", completed: "success", cancelled: "danger" };
const money = (v) => new Intl.NumberFormat("uk-UA", { style: "currency", currency: "UAH" }).format(Number(v) || 0);
const date = (v) => new Intl.DateTimeFormat("uk-UA", { dateStyle: "short", timeStyle: "short" }).format(new Date(v));
const blankProduct = { title: "", description: "", category: "rolls", price: "", image: "", is_active: true };
const CATEGORIES = [{ value: "sets", label: "Сети" }, { value: "rolls", label: "Роли" }, { value: "poke", label: "Поке та салати" }, { value: "rice", label: "Паста, локшина" }, { value: "fish", label: "Рибні страви" }, { value: "soups", label: "Супи" }, { value: "drinks", label: "Напої" }];

export default function Admin() {
  const [session, setSession] = useState(null);
  const [mfaVerified, setMfaVerified] = useState(false);
  const [checked, setChecked] = useState(false);
  const [email] = useState("ulichigor55@gmail.com");
  const [tab, setTab] = useState("dashboard");
  const [orders, setOrders] = useState([]);
  const [products, setProducts] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [restaurantSettings, setRestaurantSettings] = useState({ restaurant_name: "Feast Sushi", city: "Чернігів", phone: "+380688744734", opening_hours: {}, delivery_fee: "0", minimum_order: "0", delivery_radius_km: "0", delivery_note: "" });
  const [editingCustomer, setEditingCustomer] = useState(null);
  const [customerForm, setCustomerForm] = useState({ name: "", phone: "" });
  const [customerOrders, setCustomerOrders] = useState([]);
  const [customerOrdersLoading, setCustomerOrdersLoading] = useState(false);
  const [reviews, setReviews] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [productModal, setProductModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [productForm, setProductForm] = useState(blankProduct);

  useEffect(() => {
    if (!supabase) { setChecked(true); return undefined; }
    let active = true;
    supabase.auth.getSession().then(({ data, error: authError }) => {
      if (!active) return;
      if (authError) setError(authError.message);
      setSession(data.session);
      setChecked(true);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next); setError(""); setNotice("");
    });
    return () => { active = false; data.subscription.unsubscribe(); };
  }, []);

  useEffect(() => { setMfaVerified(false); }, [session?.user?.id]);\n\n  const isAdmin = session?.user?.app_metadata?.role === "admin" && session?.user?.email?.toLowerCase() === email;
  const loadOrders = useCallback(async () => setOrders(await getAdminOrders()), []);
  const loadProducts = useCallback(async () => {
    const { data, error: e } = await supabase.from("products").select("id,title,description,category,price,image,is_active,created_at").order("id");
    if (e) throw e; setProducts(data || []);
  }, []);
  const loadCustomers = useCallback(async () => {
    const { data, error: e } = await supabase.from("customers").select("id,name,phone,created_at").order("created_at", { ascending: false }).limit(500);
    if (e) throw e; setCustomers(data || []);
  }, []);
  const loadSettings = useCallback(async () => {
    const { data, error: e } = await supabase.from("restaurant_settings").select("*").eq("id", 1).maybeSingle();
    if (e) throw e;
    if (data) setRestaurantSettings({
      ...data,
      delivery_fee: String(data.delivery_fee),
      minimum_order: String(data.minimum_order),
      delivery_radius_km: String(data.delivery_radius_km),
      opening_hours: data.opening_hours || {}
    });
  }, []);
  const loadReviews = useCallback(async () => {
    const { data, error: e } = await supabase.from("reviews").select("id,customer_name,rating,message,is_approved,created_at").order("created_at", { ascending: false }).limit(300);
    if (e) throw e; setReviews(data || []);
  }, []);

  const refresh = useCallback(async () => {
    if (!isAdmin || !mfaVerified) return;
    setLoading(true); setError("");
    try { await Promise.all([loadOrders(), loadProducts(), loadCustomers(), loadReviews(), loadSettings()]); }
    catch (e) { setError(e.message || "Не вдалося завантажити дані панелі."); }
    finally { setLoading(false); }
  }, [isAdmin, mfaVerified, loadOrders, loadProducts, loadCustomers, loadReviews, loadSettings]);

  useEffect(() => { if (isAdmin && mfaVerified) refresh(); else { setOrders([]); setProducts([]); setCustomers([]); setReviews([]); } }, [isAdmin, mfaVerified, refresh]);

  useEffect(() => {
    if (!isAdmin || !mfaVerified) return undefined;
    const channel = supabase.channel("feast-admin-live")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "orders" }, (payload) => {
        const item = { id: payload.new.id, status: payload.new.status, total: payload.new.total, created_at: payload.new.created_at };
        setNotifications((current) => [{ id: String(item.id) + "-" + Date.now(), title: "Нове замовлення №" + item.id, detail: money(item.total) + " · " + date(item.created_at), created_at: item.created_at, orderId: item.id }, ...current].slice(0, 30));
        loadOrders().catch((e) => setError(e.message));
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "orders" }, (payload) => {
        setNotifications((current) => [{ id: String(payload.new.id) + "-status-" + Date.now(), title: "Зміна замовлення №" + payload.new.id, detail: STATUSES[payload.new.status] || payload.new.status, created_at: new Date().toISOString(), orderId: payload.new.id }, ...current].slice(0, 30));
        loadOrders().catch((e) => setError(e.message));
      }).subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [isAdmin, mfaVerified, loadOrders]);

  const login = async (event) => {
    event.preventDefault(); setLoading(true); setError(""); setNotice("");
    try {
      const { error: e } = await supabase.auth.signInWithOtp({
        email,
        options: {
          shouldCreateUser: false,
          emailRedirectTo: `${window.location.origin}${window.location.pathname}#/admin`,
        },
      });
      if (e) throw e;
      setNotice("Посилання для входу надіслано на " + email + ". Відкрийте лист і перейдіть за посиланням.");
    } catch (e) {
      setError(e.message || "Не вдалося надіслати посилання для входу.");
    } finally {
      setLoading(false);
    }
  };
  const logout = async () => { const { error: e } = await supabase.auth.signOut(); if (e) setError(e.message); };
  const changeStatus = async (id, status) => {
    setSaving(true); setError("");
    try { await updateAdminOrderStatus(id, status); setOrders((list) => list.map((o) => o.id === id ? { ...o, status } : o)); setNotice("Статус замовлення оновлено."); }
    catch (e) { setError(e.message); } finally { setSaving(false); }
  };
  const removeOrder = async (order) => {
    if (!window.confirm("Видалити замовлення №" + order.id + "?")) return;
    setSaving(true); setError("");
    try { await deleteAdminOrder(order.id); setOrders((list) => list.filter((o) => o.id !== order.id)); setNotice("Замовлення видалено."); }
    catch (e) { setError(e.message); } finally { setSaving(false); }
  };
  const openProduct = (product) => {
    setEditingProduct(product || null);
    setProductForm(product ? { title: product.title, description: product.description || "", category: product.category, price: String(product.price), image: product.image || "", is_active: product.is_active } : blankProduct);
    setProductModal(true);
  };
  const saveProduct = async (event) => {
    event.preventDefault(); setSaving(true); setError(""); setNotice("");
    const values = { ...productForm, title: productForm.title.trim(), description: productForm.description.trim(), price: Number(productForm.price), image: productForm.image.trim() };
    try {
      if (editingProduct) {
        const { error: e } = await supabase.from("products").update({ ...values, updated_at: new Date().toISOString() }).eq("id", editingProduct.id);
        if (e) throw e;
      } else {
        const { data: last, error: readError } = await supabase.from("products").select("id").order("id", { ascending: false }).limit(1).maybeSingle();
        if (readError) throw readError;
        const { error: e } = await supabase.from("products").insert({ ...values, id: Number(last?.id || 0) + 1 });
        if (e) throw e;
      }
      await loadProducts(); setProductModal(false); setNotice(editingProduct ? "Товар оновлено." : "Товар додано.");
    } catch (e) { setError(e.message || "Не вдалося зберегти товар."); }
    finally { setSaving(false); }
  };
  const toggleProduct = async (product) => {
    setSaving(true); setError("");
    try {
      const { error: e } = await supabase.from("products").update({ is_active: !product.is_active, updated_at: new Date().toISOString() }).eq("id", product.id);
      if (e) throw e; await loadProducts(); setNotice(product.is_active ? "Товар приховано з меню." : "Товар опубліковано.");
    } catch (e) { setError(e.message); } finally { setSaving(false); }
  };
  const moderateReview = async (review, approved) => {
    setSaving(true); setError("");
    try { const { error: e } = await supabase.from("reviews").update({ is_approved: approved }).eq("id", review.id); if (e) throw e; await loadReviews(); setNotice(approved ? "Відгук опубліковано." : "Відгук приховано."); }
    catch (e) { setError(e.message); } finally { setSaving(false); }
  };
  const saveSettings = async (event) => {
    event.preventDefault(); setSaving(true); setError(""); setNotice("");
    const values = { ...restaurantSettings, id: 1, delivery_fee: Number(restaurantSettings.delivery_fee), minimum_order: Number(restaurantSettings.minimum_order), delivery_radius_km: Number(restaurantSettings.delivery_radius_km), updated_at: new Date().toISOString() };
    try {
      const { error: e } = await supabase.from("restaurant_settings").upsert(values, { onConflict: "id" });
      if (e) throw e; setNotice("Налаштування ресторану збережено.");
    } catch (e) { setError(e.message); } finally { setSaving(false); }
  };
  const openCustomer = (customer) => { setEditingCustomer(customer); setCustomerForm({ name: customer.name || "", phone: customer.phone || "" }); };
  const viewCustomerOrders = async (customer) => {
    setEditingCustomer(customer); setCustomerForm({ name: customer.name || "", phone: customer.phone || "" });
    setCustomerOrders([]); setCustomerOrdersLoading(true);
    try {
      const { data, error: e } = await supabase.from("orders").select("id,created_at,status,total,delivery_address,notes,items:order_items(id,product_title,unit_price,quantity,line_total)").eq("customer_id", customer.id).order("created_at", { ascending: false }).limit(100);
      if (e) throw e;
      setCustomerOrders(data || []);
    } catch (e) { setError(e.message || "Не вдалося завантажити історію замовлень."); }
    finally { setCustomerOrdersLoading(false); }
  };

  const exportOrders = () => {
    const headers = ["Номер", "Дата", "Клієнт", "Телефон", "Адреса", "Склад", "Доставка", "Сума", "Статус", "Примітка"];
    const rows = filteredOrders.map((o) => [o.id, date(o.created_at), o.customer?.name || o.customer_name || "", o.customer?.phone || o.customer_phone || "", o.delivery_address || "", (o.items || []).map((i) => `${i.product_title} x${i.quantity}`).join("; "), o.delivery_fee || 0, o.total || 0, STATUSES[o.status] || o.status, o.notes || ""]);
    const csv = [headers, ...rows].map((row) => row.map((v) => `"${String(v ?? "").replace(/"/g, "\\\"\\\"")}"`).join(";")).join("\r\n");
    const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a"); link.href = url; link.download = `feast-sushi-orders-${new Date().toISOString().slice(0,10)}.csv`;
    document.body.appendChild(link); link.click(); link.remove(); URL.revokeObjectURL(url);
  };

  const saveCustomer = async (event) => {
    event.preventDefault(); setSaving(true); setError(""); setNotice("");
    try {
      const { error: e } = await supabase.from("customers").update({ name: customerForm.name.trim(), phone: customerForm.phone.trim(), updated_at: new Date().toISOString() }).eq("id", editingCustomer.id);
      if (e) throw e; await loadCustomers(); setEditingCustomer(null); setNotice("Дані клієнта оновлено.");
    } catch (e) { setError(e.message); } finally { setSaving(false); }
  };

  const deleteReview = async (review) => {
    if (!window.confirm("Видалити відгук?")) return;
    setSaving(true); setError("");
    try { const { error: e } = await supabase.from("reviews").delete().eq("id", review.id); if (e) throw e; await loadReviews(); setNotice("Відгук видалено."); }
    catch (e) { setError(e.message); } finally { setSaving(false); }
  };

  const filteredOrders = useMemo(() => orders.filter((o) => (filter === "all" || o.status === filter) && (String(o.id).includes(query) || (o.customer?.name || o.customer_name || "").toLowerCase().includes(query.toLowerCase()) || (o.customer?.phone || o.customer_phone || "").includes(query))), [orders, filter, query]);
  const revenue = orders.filter((o) => o.status === "completed").reduce((sum, o) => sum + Number(o.total || 0), 0);
  const newOrders = orders.filter((o) => o.status === "new").length;

  if (!checked) return <Container className="admin-page py-5 text-center"><Spinner animation="border" /><p>Перевіряємо авторизацію…</p></Container>;
  if (!supabase) return <Container className="admin-page py-5"><Alert variant="danger">Supabase не налаштовано. Перевірте змінні середовища.</Alert></Container>;
  if (!session) return <Container className="admin-page py-5"><Row className="justify-content-center"><Col xs={12} md={7} lg={5}><Card className="admin-login-card"><Card.Body className="p-4 p-md-5"><p className="admin-eyebrow">FEAST SUSHI</p><h1 className="h2">Панель адміністратора</h1><p className="text-muted mb-4">Увійдіть до робочого простору ресторану.</p>{error && <Alert variant="danger">{error}</Alert>}<Form onSubmit={login}><Form.Group className="mb-4"><Form.Label>Адміністратор</Form.Label><Form.Control type="email" value={email} readOnly disabled /></Form.Group><Button type="submit" variant="dark" className="w-100" disabled={loading}>{loading ? "Надсилаємо…" : "Надіслати посилання для входу"}</Button><p className="small text-muted mt-3 mb-0">Пароль не потрібен. Одноразове посилання прийде на пошту адміністратора.</p></Form></Card.Body></Card></Col></Row></Container>;
  if (!isAdmin) return <Container className="admin-page py-5"><Alert variant="warning">У цього облікового запису немає прав адміністратора.</Alert><Button variant="outline-light" onClick={logout}>Вийти</Button></Container>;\n  if (!mfaVerified) return <AuthMFA onVerified={() => setMfaVerified(true)} title="Захищений вхід адміністратора" description="Після посилання з email підтвердіть вхід одноразовим кодом. Для доступу до панелі обов’язкова двофакторна авторизація." />;

  return <Container fluid className="admin-page py-4 py-md-5">
    <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4"><div><p className="admin-eyebrow mb-1">FEAST SUSHI · CONTROL CENTER</p><h1 className="h2 mb-1">Адміністративна панель</h1><p className="text-muted mb-0">{session.user.email}</p></div><div className="d-flex gap-2"><Button variant="outline-light" onClick={refresh} disabled={loading}>{loading ? "Оновлення…" : "Оновити дані"}</Button><Button variant="dark" onClick={logout}>Вийти</Button></div></div>
    {error && <Alert variant="danger" dismissible onClose={() => setError("")}>{error}</Alert>}{notice && <Alert variant="success" dismissible onClose={() => setNotice("")}>{notice}</Alert>}
    <Nav variant="pills" activeKey={tab} onSelect={(key) => setTab(key)} className="admin-tabs mb-4 flex-wrap">
      <Nav.Item><Nav.Link eventKey="dashboard">Огляд</Nav.Link></Nav.Item><Nav.Item><Nav.Link eventKey="orders">Замовлення {newOrders > 0 && <Badge bg="danger">{newOrders}</Badge>}</Nav.Link></Nav.Item><Nav.Item><Nav.Link eventKey="products">Меню ({products.length})</Nav.Link></Nav.Item><Nav.Item><Nav.Link eventKey="customers">Клієнти ({customers.length})</Nav.Link></Nav.Item><Nav.Item><Nav.Link eventKey="reviews">Відгуки ({reviews.filter((r) => !r.is_approved).length} нових)</Nav.Link></Nav.Item><Nav.Item><Nav.Link eventKey="settings">Налаштування</Nav.Link></Nav.Item>
    </Nav>
    {tab === "dashboard" && <>
      <Row className="g-3 mb-4"><Col xs={6} xl={3}><Card className="admin-stat"><Card.Body><span>Усього замовлень</span><strong>{orders.length}</strong></Card.Body></Card></Col><Col xs={6} xl={3}><Card className="admin-stat"><Card.Body><span>Нові замовлення</span><strong>{newOrders}</strong></Card.Body></Card></Col><Col xs={6} xl={3}><Card className="admin-stat"><Card.Body><span>Виконана виручка</span><strong>{money(revenue)}</strong></Card.Body></Card></Col><Col xs={6} xl={3}><Card className="admin-stat"><Card.Body><span>Активні позиції меню</span><strong>{products.filter((p) => p.is_active).length}</strong></Card.Body></Card></Col></Row>
      <Row className="g-3"><Col xl={7}><Card className="admin-orders-card h-100"><Card.Header><strong>Останні замовлення</strong><Button size="sm" variant="link" onClick={() => setTab("orders")}>Усі замовлення →</Button></Card.Header><Card.Body className="p-0">{orders.length ? <div className="table-responsive"><Table hover className="mb-0"><thead><tr><th>№</th><th>Клієнт</th><th>Сума</th><th>Статус</th></tr></thead><tbody>{orders.slice(0, 6).map((o) => <tr key={o.id}><td>#{o.id}</td><td>{o.customer?.name || o.customer_name || "Гість"}</td><td>{money(o.total)}</td><td><Badge bg={VARIANTS[o.status] || "secondary"}>{STATUSES[o.status] || o.status}</Badge></td></tr>)}</tbody></Table></div> : <p className="p-3 mb-0 text-muted">Замовлень поки немає.</p>}</Card.Body></Card></Col><Col xl={5}><Card className="admin-orders-card h-100"><Card.Header><strong>Сповіщення в реальному часі</strong><Badge bg="dark" className="float-end">{notifications.length}</Badge></Card.Header><Card.Body className="admin-notifications">{notifications.length ? notifications.map((n) => <div className="admin-notification" key={n.id}><strong>{n.title}</strong><span>{n.detail}</span></div>) : <p className="text-muted mb-0">Тут з’являтимуться нові замовлення та зміни статусів, поки панель відкрита.</p>}</Card.Body></Card></Col></Row>
    </>}
    {tab === "orders" && <Card className="admin-orders-card"><Card.Header className="d-flex flex-wrap justify-content-between gap-2"><strong>Керування замовленнями</strong><div className="d-flex flex-wrap gap-2"><Button size="sm" variant="outline-dark" onClick={exportOrders}>Експорт CSV</Button><Form.Control size="sm" placeholder="Пошук №, клієнт, телефон" value={query} onChange={(e) => setQuery(e.target.value)} /><Form.Select size="sm" value={filter} onChange={(e) => setFilter(e.target.value)}><option value="all">Усі статуси</option>{Object.entries(STATUSES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Form.Select></div></Card.Header><Card.Body className="p-0">{filteredOrders.length ? <div className="table-responsive"><Table hover className="admin-orders-table mb-0"><thead><tr><th>№ / Дата</th><th>Клієнт</th><th>Склад</th><th>Доставка</th><th>Сума</th><th>Статус / Дії</th></tr></thead><tbody>{filteredOrders.map((o) => <tr key={o.id}><td><strong>#{o.id}</strong><div className="small text-muted">{date(o.created_at)}</div></td><td>{o.customer?.name || o.customer_name || "—"}<div><a href={"tel:" + (o.customer?.phone || o.customer_phone || "")}>{o.customer?.phone || o.customer_phone || "—"}</a></div></td><td><ul className="admin-item-list">{(o.items || []).map((i) => <li key={i.id}>{i.product_title} × {i.quantity} <span>{money(i.line_total)}</span></li>)}</ul></td><td>{o.delivery_address}<div className="small text-muted">{o.notes}</div></td><td><strong>{money(o.total)}</strong><div className="small text-muted">Доставка: {money(o.delivery_fee)}</div></td><td><Badge bg={VARIANTS[o.status] || "secondary"} className="mb-2">{STATUSES[o.status] || o.status}</Badge><Form.Select size="sm" className="mb-2" value={o.status} disabled={saving} onChange={(e) => changeStatus(o.id, e.target.value)}>{Object.entries(STATUSES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Form.Select><Button size="sm" variant="outline-danger" disabled={saving} onClick={() => removeOrder(o)}>Видалити</Button></td></tr>)}</tbody></Table></div> : <p className="p-4 mb-0 text-muted">За цими параметрами замовлень немає.</p>}</Card.Body></Card>}
    {tab === "products" && <Card className="admin-orders-card"><Card.Header className="d-flex justify-content-between align-items-center"><strong>Меню та каталог</strong><Button size="sm" variant="dark" onClick={() => openProduct(null)}>+ Додати страву</Button></Card.Header><Card.Body className="p-0"><div className="table-responsive"><Table hover className="admin-orders-table mb-0"><thead><tr><th>Назва</th><th>Категорія</th><th>Ціна</th><th>Статус</th><th>Дії</th></tr></thead><tbody>{products.map((p) => <tr key={p.id}><td><strong>{p.title}</strong><div className="small text-muted">{p.description}</div></td><td>{CATEGORIES.find((c) => c.value === p.category)?.label || p.category}</td><td>{money(p.price)}</td><td><Badge bg={p.is_active ? "success" : "secondary"}>{p.is_active ? "Опубліковано" : "Приховано"}</Badge></td><td><div className="d-flex gap-2"><Button size="sm" variant="outline-dark" onClick={() => openProduct(p)}>Редагувати</Button><Button size="sm" variant="outline-secondary" disabled={saving} onClick={() => toggleProduct(p)}>{p.is_active ? "Приховати" : "Опублікувати"}</Button></div></td></tr>)}</tbody></Table></div></Card.Body></Card>}
    {tab === "customers" && <Card className="admin-orders-card"><Card.Header><strong>Клієнтська база</strong><span className="text-muted small">Останні 500 записів · записи з історією замовлень не видаляються</span></Card.Header><Card.Body className="p-0"><div className="table-responsive"><Table hover className="mb-0"><thead><tr><th>Клієнт</th><th>Телефон</th><th>Дата реєстрації</th><th>Дії</th></tr></thead><tbody>{customers.map((c) => <tr key={c.id}><td>{c.name}</td><td><a href={"tel:" + c.phone}>{c.phone}</a></td><td>{date(c.created_at)}</td><td><div className="d-flex flex-wrap gap-2"><Button size="sm" variant="outline-dark" onClick={() => openCustomer(c)}>Редагувати</Button><Button size="sm" variant="outline-secondary" onClick={() => viewCustomerOrders(c)}>Історія</Button></div></td></tr>)}</tbody></Table></div></Card.Body></Card>}
    {tab === "reviews" && <Card className="admin-orders-card"><Card.Header><strong>Модерація відгуків</strong></Card.Header><Card.Body>{reviews.length ? <div className="d-grid gap-3">{reviews.map((r) => <div className="admin-review" key={r.id}><div className="d-flex justify-content-between gap-2"><strong>{r.customer_name}</strong><Badge bg={r.is_approved ? "success" : "warning"}>{r.is_approved ? "Опубліковано" : "Очікує перевірки"}</Badge></div><div className="text-warning">{"★".repeat(r.rating)}{"☆".repeat(5-r.rating)}</div><p className="my-2">{r.message}</p><div className="d-flex flex-wrap justify-content-between gap-2"><small className="text-muted">{date(r.created_at)}</small><div className="d-flex gap-2"><Button size="sm" variant={r.is_approved ? "outline-secondary" : "success"} disabled={saving} onClick={() => moderateReview(r, !r.is_approved)}>{r.is_approved ? "Приховати" : "Опублікувати"}</Button><Button size="sm" variant="outline-danger" disabled={saving} onClick={() => deleteReview(r)}>Видалити</Button></div></div></div>)}</div> : <p className="text-muted mb-0">Відгуків поки немає.</p>}</Card.Body></Card>}
    {tab === "settings" && <Row className="g-3"><Col xl={8}><Card className="admin-orders-card"><Card.Header><strong>Налаштування ресторану та доставки</strong></Card.Header><Card.Body><Form onSubmit={saveSettings}><Row><Col md={6}><Form.Group className="mb-3"><Form.Label>Назва ресторану</Form.Label><Form.Control required value={restaurantSettings.restaurant_name} onChange={(e) => setRestaurantSettings({ ...restaurantSettings, restaurant_name: e.target.value })} /></Form.Group></Col><Col md={6}><Form.Group className="mb-3"><Form.Label>Місто</Form.Label><Form.Control required value={restaurantSettings.city} onChange={(e) => setRestaurantSettings({ ...restaurantSettings, city: e.target.value })} /></Form.Group></Col><Col md={6}><Form.Group className="mb-3"><Form.Label>Телефон</Form.Label><Form.Control required value={restaurantSettings.phone} onChange={(e) => setRestaurantSettings({ ...restaurantSettings, phone: e.target.value })} /></Form.Group></Col><Col md={4}><Form.Group className="mb-3"><Form.Label>Вартість доставки, грн</Form.Label><Form.Control type="number" min="0" step="0.01" value={restaurantSettings.delivery_fee} onChange={(e) => setRestaurantSettings({ ...restaurantSettings, delivery_fee: e.target.value })} /></Form.Group></Col><Col md={4}><Form.Group className="mb-3"><Form.Label>Мінімальне замовлення, грн</Form.Label><Form.Control type="number" min="0" step="0.01" value={restaurantSettings.minimum_order} onChange={(e) => setRestaurantSettings({ ...restaurantSettings, minimum_order: e.target.value })} /></Form.Group></Col><Col md={4}><Form.Group className="mb-3"><Form.Label>Радіус доставки, км</Form.Label><Form.Control type="number" min="0" step="0.5" value={restaurantSettings.delivery_radius_km} onChange={(e) => setRestaurantSettings({ ...restaurantSettings, delivery_radius_km: e.target.value })} /></Form.Group></Col></Row><h6 className="mt-3">Графік роботи</h6><Row><Col sm={6}><Form.Group className="mb-2"><Form.Label>Понеділок</Form.Label><Form.Control value={restaurantSettings.opening_hours?.monday || ""} placeholder="10:00-22:00 або вихідний" onChange={(e) => setRestaurantSettings({ ...restaurantSettings, opening_hours: { ...restaurantSettings.opening_hours, monday: e.target.value } })} /></Form.Group></Col><Col sm={6}><Form.Group className="mb-2"><Form.Label>Вівторок</Form.Label><Form.Control value={restaurantSettings.opening_hours?.tuesday || ""} placeholder="10:00-22:00 або вихідний" onChange={(e) => setRestaurantSettings({ ...restaurantSettings, opening_hours: { ...restaurantSettings.opening_hours, tuesday: e.target.value } })} /></Form.Group></Col><Col sm={6}><Form.Group className="mb-2"><Form.Label>Середа</Form.Label><Form.Control value={restaurantSettings.opening_hours?.wednesday || ""} placeholder="10:00-22:00 або вихідний" onChange={(e) => setRestaurantSettings({ ...restaurantSettings, opening_hours: { ...restaurantSettings.opening_hours, wednesday: e.target.value } })} /></Form.Group></Col><Col sm={6}><Form.Group className="mb-2"><Form.Label>Четвер</Form.Label><Form.Control value={restaurantSettings.opening_hours?.thursday || ""} placeholder="10:00-22:00 або вихідний" onChange={(e) => setRestaurantSettings({ ...restaurantSettings, opening_hours: { ...restaurantSettings.opening_hours, thursday: e.target.value } })} /></Form.Group></Col><Col sm={6}><Form.Group className="mb-2"><Form.Label>П’ятниця</Form.Label><Form.Control value={restaurantSettings.opening_hours?.friday || ""} placeholder="10:00-22:00 або вихідний" onChange={(e) => setRestaurantSettings({ ...restaurantSettings, opening_hours: { ...restaurantSettings.opening_hours, friday: e.target.value } })} /></Form.Group></Col><Col sm={6}><Form.Group className="mb-2"><Form.Label>Субота</Form.Label><Form.Control value={restaurantSettings.opening_hours?.saturday || ""} placeholder="10:00-22:00 або вихідний" onChange={(e) => setRestaurantSettings({ ...restaurantSettings, opening_hours: { ...restaurantSettings.opening_hours, saturday: e.target.value } })} /></Form.Group></Col><Col sm={6}><Form.Group className="mb-2"><Form.Label>Неділя</Form.Label><Form.Control value={restaurantSettings.opening_hours?.sunday || ""} placeholder="10:00-22:00 або вихідний" onChange={(e) => setRestaurantSettings({ ...restaurantSettings, opening_hours: { ...restaurantSettings.opening_hours, sunday: e.target.value } })} /></Form.Group></Col></Row><Form.Group className="my-3"><Form.Label>Примітка щодо доставки</Form.Label><Form.Control as="textarea" rows={3} value={restaurantSettings.delivery_note} onChange={(e) => setRestaurantSettings({ ...restaurantSettings, delivery_note: e.target.value })} /></Form.Group><Button type="submit" variant="dark" disabled={saving}>{saving ? "Зберігаємо…" : "Зберегти налаштування"}</Button></Form></Card.Body></Card></Col><Col xl={4}><Card className="admin-orders-card"><Card.Header><strong>Стан системи</strong></Card.Header><Card.Body><p>Підключення до Supabase: <Badge bg="success">активне</Badge></p><p>Оновлення замовлень: <Badge bg="success">Realtime</Badge></p><p>Роль поточного користувача: <Badge bg="dark">admin</Badge></p><p className="text-muted small mb-0">Налаштування доступні лише адміністратору. Не додавайте service_role ключ до браузерного застосунку.</p></Card.Body></Card></Col></Row>}
    <Modal show={Boolean(editingCustomer)} onHide={() => { setEditingCustomer(null); setCustomerOrders([]); }} centered><Modal.Header closeButton><Modal.Title>Редагувати клієнта</Modal.Title></Modal.Header><Form onSubmit={saveCustomer}><Modal.Body><Form.Group className="mb-3"><Form.Label>Ім’я</Form.Label><Form.Control required value={customerForm.name} onChange={(e) => setCustomerForm({ ...customerForm, name: e.target.value })} /></Form.Group><Form.Group><Form.Label>Телефон</Form.Label><Form.Control required value={customerForm.phone} onChange={(e) => setCustomerForm({ ...customerForm, phone: e.target.value })} /></Form.Group><p className="small text-muted mt-3 mb-0">Історія замовлень клієнта: {customerOrdersLoading ? "завантажується…" : `${customerOrders.length} записів`}</p>{!customerOrdersLoading && customerOrders.length > 0 && <div className="mt-3"><strong>Останні замовлення</strong>{customerOrders.map((o) => <div className="border rounded p-2 mt-2" key={o.id}><div className="d-flex justify-content-between"><strong>#{o.id}</strong><Badge bg={VARIANTS[o.status] || "secondary"}>{STATUSES[o.status] || o.status}</Badge></div><small className="text-muted">{date(o.created_at)}</small><div>{money(o.total)}</div><small>{(o.items || []).map((i) => `${i.product_title} × ${i.quantity}`).join(", ")}</small></div>)}</div>}<p className="small text-muted mt-3 mb-0">Клієнта не можна видалити з цієї панелі, щоб не пошкодити історію замовлень.</p></Modal.Body><Modal.Footer><Button variant="outline-secondary" onClick={() => setEditingCustomer(null)}>Скасувати</Button><Button type="submit" variant="dark" disabled={saving}>{saving ? "Зберігаємо…" : "Зберегти"}</Button></Modal.Footer></Form></Modal>
    <Modal show={productModal} onHide={() => setProductModal(false)} centered><Modal.Header closeButton><Modal.Title>{editingProduct ? "Редагувати страву" : "Нова страва"}</Modal.Title></Modal.Header><Form onSubmit={saveProduct}><Modal.Body><Form.Group className="mb-3"><Form.Label>Назва</Form.Label><Form.Control required minLength={2} maxLength={120} value={productForm.title} onChange={(e) => setProductForm({ ...productForm, title: e.target.value })} /></Form.Group><Form.Group className="mb-3"><Form.Label>Опис</Form.Label><Form.Control as="textarea" rows={3} maxLength={1000} value={productForm.description} onChange={(e) => setProductForm({ ...productForm, description: e.target.value })} /></Form.Group><Row><Col sm={6}><Form.Group className="mb-3"><Form.Label>Категорія</Form.Label><Form.Select value={productForm.category} onChange={(e) => setProductForm({ ...productForm, category: e.target.value })}>{CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}</Form.Select></Form.Group></Col><Col sm={6}><Form.Group className="mb-3"><Form.Label>Ціна, грн</Form.Label><Form.Control required type="number" min="0" step="0.01" value={productForm.price} onChange={(e) => setProductForm({ ...productForm, price: e.target.value })} /></Form.Group></Col></Row><Form.Group className="mb-3"><Form.Label>Назва файлу зображення</Form.Label><Form.Control placeholder="California.webp" value={productForm.image} onChange={(e) => setProductForm({ ...productForm, image: e.target.value })} /><Form.Text>Зображення має бути розміщене в public/images.</Form.Text></Form.Group>{editingProduct && <Form.Check type="switch" label="Опубліковано в меню" checked={productForm.is_active} onChange={(e) => setProductForm({ ...productForm, is_active: e.target.checked })} />}</Modal.Body><Modal.Footer><Button variant="outline-secondary" onClick={() => setProductModal(false)}>Скасувати</Button><Button type="submit" variant="dark" disabled={saving}>{saving ? "Зберігаємо…" : "Зберегти"}</Button></Modal.Footer></Form></Modal>
  </Container>;
}
