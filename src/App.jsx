import React from "react";
import { HashRouter as Router, Route, Switch } from "react-router-dom";
import Header from "./components/Header";
import InstallAppButton from "./components/InstallAppButton";
import Items from "./components/Items";
import Footer from "./components/Footer";
import Categories from "./components/Categories";

import Home from "./pages/Home";
import About from "./pages/About";
import Blog from "./pages/Blog";
import Contact from "./pages/Contact";
import Admin from "./pages/Admin";
import Account from "./pages/Account";
import Gallery from "./pages/Gallery";
import { getProducts, isSupabaseConfigured, supabase } from "./lib/supabase";

const CART_STORAGE_KEY = "feast-sushi-cart";

function isValidSavedOrder(item) {
  return (
    item &&
    (typeof item.id === "string" || typeof item.id === "number") &&
    Number.isFinite(Number(item.price)) &&
    Number(item.price) >= 0 &&
    Number.isFinite(Number(item.amount)) &&
    Number(item.amount) >= 1
  );
}

class App extends React.Component {
  constructor(props) {
    super(props);
    this.state = {
      orders: [],
      activeCategory: "all",
      searchQuery: "",
      categories: [
        { key: "all", name: "Усе" },
        { key: "sets", name: "Grand сети" },
        { key: "rolls", name: "Grand роли" },
        { key: "poke", name: "Поке і салати" },
        { key: "rice", name: "Паста, локшина" },
        { key: "fish", name: "Рибні страви" },
        { key: "soups", name: "Супи" },
        { key: "drinks", name: "Напої" },
      ],
      items: [
        {
          id: 1,
          title: "Сет \"Три Дракони\"",
          img: "grand-networks.webp",
          desc: "Червоний дракон, Золотий дракон, Зелений дракон",
          category: "sets",
          price: "700",
          amount: "1",
        },
        {
          id: 2,
          title: "Каліфорнія з тунцем",
          img: "grand-roles.webp",
          desc: "Тунець, Огірок, Масага, Соус спайс, Авокадо",
          category: "rolls",
          price: "89.99",
          amount: "1",
        },
        {
          id: 3,
          title: "Поке і салати",
          img: "Poke-and-salads.webp",
          desc: "Поке і салати",
          category: "poke",
          price: "73",
          amount: "1",
        },
        {
          id: 4,
          title: "Паста, локшина",
          img: "Pasta-lokshina.webp",
          desc: "Паста, локшина",
          category: "rice",
          price: "57",
          amount: "1",
        },
        {
          id: 5,
          title: "Мідії у вершковому соусі",
          img: "Ribni-stravi.webp",
          desc: "Рибні страви",
          category: "fish",
          price: "720",
          amount: "1",
        },
        {
          id: 6,
          title: "Супи",
          img: "Soup-and.webp",
          desc: "Супи",
          category: "soups",
          price: "49",
          amount: "1",
        },
        {
          id: 7,
          title: "Сік Сандора в асортименті 1л.",
          img: "Napoi.webp",
          desc: "Напої",
          category: "drinks",
          price: "75",
          amount: "1",
        },
        {
          id: 8,
          title: "Grand сет \"Три філадельфії\"",
          img: "grand-set-filadelfii.webp",
          desc: "Філадельфія з лососем, Філадельфія з тунцем, Філадельфія з вугрем",
          category: "sets",
          price: "1290",
          amount: "1",
        },
        {
          id: 9,
          title: "Grand cет \"5 смаків\"",
          img: "5 flavors.webp",
          desc: "Філадельфія з лососем, Філадельфія з тунцем, Каліфорнія з тунцем, Зелений дракон, Унагі рол з криветкою",
          category: "sets",
          price: "1775",
          amount: "1",
        },
        {
          id: 10,
          title: "Каліфорнія з лососем",
          img: "California.webp",
          desc: "Лосось, Огірок, Масага, Соус спайс, Авокадо",
          category: "rolls",
          price: "360",
          amount: "1",
        },
        {
          id: 11,
          title: "Каліфорнія з креветкою",
          img: "California-2.webp",
          desc: "Креветка темпура, Огірок, Масага, Соус спайс, Авокадо",
          category: "rolls",
          price: "370",
          amount: "1",
        },
        {
          id: 12,
          title: "Королівські креветки з пармезаном",
          img: "Ribni-stravi-2.webp",
          desc: "Рибні страви",
          category: "fish",
          price: "720",
          amount: "1",
        },
        {
          id: 13,
          title: "Гранд соте з морепродуктами",
          img: "Ribni-stravi-3.webp",
          desc: "Рибні страви",
          category: "fish",
          price: "1200",
          amount: "1",
        },
        {
          id: 14,
          title: "Гранд Плато Гриль",
          img: "Ribni-stravi-4.webp",
          desc: "Рибні страви",
          category: "fish",
          price: "1250",
          amount: "1",
        },
        {
          id: 15,
          title: "Запечені креветки у вершковому соусі",
          img: "Ribni-stravi-5.webp",
          desc: "Рибні страви",
          category: "fish",
          price: "430",
          amount: "1",
        },
        {
          id: 16,
          title: "Запечені креветки з манго",
          img: "Ribni-stravi-6.webp",
          desc: "Рибні страви",
          category: "fish",
          price: "630",
          amount: "1",
        },
        {
          id: 17,
          title: "Сік Rich",
          img: "Napoi-2.webp",
          desc: "Напої",
          category: "drinks",
          price: "45",
          amount: "1",
        },
        {
          id: 18,
          title: "Coca cola",
          img: "Napoi-3.webp",
          desc: "Напої",
          category: "drinks",
          price: "85",
          amount: "1",
        },
        {
          id: 19,
          title: "Bonaqua",
          img: "Bonaqua.webp",
          desc: "Напої",
          category: "drinks",
          price: "75",
          amount: "1",
        },
        {
          id: 20,
          title: "Мисо Суп С Лососем",
          img: "Soup-and-2.webp",
          desc: "Состав: Мясо бульон, лосось, вакаме, кунжут, зеленый лук",
          category: "soups",
          price: "146",
          amount: "1",
        },
        {
          id: 21,
          title: "Мисо Суп Классический",
          img: "Soup-and-3.webp",
          desc: "Состав: Мисо бульон, вакаме, кунжут, зеленый лук",
          category: "soups",
          price: "43",
          amount: "1",
        },
        {
          id: 22,
          title: "Салат Цезар з куркою",
          img: "Poke-and-salads-2.webp",
          desc: "Салат Айсберг, салат Лолло Біонда, соус Цезар, смажена курка, бекон, помідори чері, перепелині яйця, пармезан,",
          category: "poke",
          price: "189",
          amount: "1",
        },
        {
          id: 23,
          title: "Поке боул з креветками",
          img: "Poke-and-salads-3.webp",
          desc: "Креветки, авокадо, апельсин, салат айсберг, огірок, манговий соус,соєвий соус, рис, ікра, мікрогрін Вага - 380 г",
          category: "poke",
          price: "194",
          amount: "1",
        },
      ],
    };

    this.addToOrder = this.addToOrder.bind(this);
    this.deleteOrder = this.deleteOrder.bind(this);
    this.chooseCategory = this.chooseCategory.bind(this);
    this.updateSearchQuery = this.updateSearchQuery.bind(this);
    this.changeOrderAmount = this.changeOrderAmount.bind(this);
    this.clearOrder = this.clearOrder.bind(this);
  }

  componentDidMount() {
    try {
      const savedOrders = window.localStorage.getItem(CART_STORAGE_KEY);
      if (savedOrders) {
        const parsedOrders = JSON.parse(savedOrders);
        if (!Array.isArray(parsedOrders) || !parsedOrders.every(isValidSavedOrder)) {
          throw new Error("Збережений кошик має некоректний формат.");
        }
        this.setState({
          orders: parsedOrders.map((item) => ({
            ...item,
            amount: Number(item.amount),
          })),
        });
      }
    } catch (error) {
      console.error("Не вдалося відновити кошик:", error);
    }

    if (isSupabaseConfigured) {
      getProducts()
        .then((items) => { if (items && items.length) this.setState({ items }); })
        .catch((error) => console.error("Не вдалося завантажити меню з Supabase:", error));

      const openAccountAfterAuth = () => {
        const params = new URLSearchParams(window.location.search);
        if (params.get("auth") !== "account") return;
        window.history.replaceState({}, document.title, window.location.pathname);
        window.location.hash = "/account";
      };

      this.authSubscription = supabase.auth.onAuthStateChange((event, session) => {
        if (event === "SIGNED_IN" && session) openAccountAfterAuth();
      }).data.subscription;

      supabase.auth.getSession().then(({ data, error }) => {
        if (error) console.error("Помилка перевірки сесії:", error);
        if (data.session) openAccountAfterAuth();
      });
    }
  }

  componentWillUnmount() {
    if (this.authSubscription) this.authSubscription.unsubscribe();
  }

  componentDidUpdate(previousProps, previousState) {
    if (previousState.orders === this.state.orders) return;

    try {
      if (this.state.orders.length > 0) {
        window.localStorage.setItem(
          CART_STORAGE_KEY,
          JSON.stringify(this.state.orders)
        );
      } else {
        window.localStorage.removeItem(CART_STORAGE_KEY);
      }
    } catch (error) {
      console.error("Не вдалося зберегти кошик у браузері:", error);
    }
  }

  getVisibleItems() {
    const { items, activeCategory, searchQuery } = this.state;
    const query = searchQuery.trim().toLocaleLowerCase("uk-UA");

    return items.filter((item) => {
      const matchesCategory =
        activeCategory === "all" || item.category === activeCategory;
      const searchableText = `${item.title || ""} ${item.desc || item.description || ""}`
        .toLocaleLowerCase("uk-UA");

      return matchesCategory && searchableText.includes(query);
    });
  }

  render() {
    const visibleItems = this.getVisibleItems();

    return (
      <Router>
        <Header
          orders={this.state.orders}
          onDelete={this.deleteOrder}
          onChangeAmount={this.changeOrderAmount}
          onClear={this.clearOrder}
        />
        <InstallAppButton />
        <Switch>
          <Route
            exact
            path="/"
            render={() => (
              <>
                <Home />
                <Categories
                  categories={this.state.categories}
                  activeCategory={this.state.activeCategory}
                  searchQuery={this.state.searchQuery}
                  resultCount={visibleItems.length}
                  chooseCategory={this.chooseCategory}
                  onSearchChange={this.updateSearchQuery}
                />
                <Items
                  items={visibleItems}
                  orders={this.state.orders}
                  onAdd={this.addToOrder}
                  onResetFilters={() => {
                    this.setState({ activeCategory: "all", searchQuery: "" });
                  }}
                />
              </>
            )}
          />
          <Route exact path="/about" component={About} />
          <Route exact path="/gallery" component={Gallery} />
          <Route exact path="/blog" component={Blog} />
          <Route exact path="/contact" component={Contact} />
          <Route exact path="/admin" component={Admin} />
          <Route exact path="/account" component={Account} />
        </Switch>
        <Footer />
      </Router>
    );
  }

  chooseCategory(category) {
    this.setState({ activeCategory: category });
  }

  updateSearchQuery(searchQuery) {
    this.setState({ searchQuery });
  }

  deleteOrder(id) {
    this.setState(({ orders }) => ({
      orders: orders.filter((item) => item.id !== id),
    }));
  }

  changeOrderAmount(id, delta) {
    this.setState(({ orders }) => ({
      orders: orders.map((item) =>
        item.id === id
          ? { ...item, amount: Math.max(1, Number(item.amount) + delta) }
          : item
      ),
    }));
  }

  clearOrder() {
    this.setState({ orders: [] });
  }

  addToOrder(item) {
    this.setState((prevState) => {
      const existingItem = prevState.orders.find((orderItem) => orderItem.id === item.id);

      if (existingItem) {
        return {
          orders: prevState.orders.map((orderItem) =>
            orderItem.id === item.id
              ? { ...orderItem, amount: Number(orderItem.amount) + 1 }
              : orderItem
          ),
        };
      }

      return {
        orders: [...prevState.orders, { ...item, amount: 1 }],
      };
    });
  }
}

export default App;
