import { Container } from "react-bootstrap";
import Carousel from "react-bootstrap/Carousel";
import Button from "react-bootstrap/Button";
import Image from "react-bootstrap/Image";

function scrollToMenu() {
  document.getElementById("menu")?.scrollIntoView({
    behavior: "smooth",
    block: "start",
  });
}

function Poster() {
  return (
    <Container fluid className="Poster">
      <Carousel>
        <Carousel.Item>
          <Image
            className="d-block w-100"
            src="https://images.pexels.com/photos/10692490/pexels-photo-10692490.jpeg?cs=srgb&dl=pexels-yang-hao-155871170-10692490.jpg&fm=jpg"
            alt="Свіжі роли з лососем на тарілці"
          />
          <Carousel.Caption className="PosterBlock">
            <div className="Poster__title">
              <h3>Гігасет 2000 г: «Три дракони» та «Три Філадельфії»</h3>
            </div>
            <div className="Poster__descr">
              <p>Подарункова упаковка та скляна тортниця</p>
            </div>
            <Button className="Poster__btn" variant="light" onClick={scrollToMenu}>
              Переглянути меню
            </Button>
          </Carousel.Caption>
        </Carousel.Item>
        <Carousel.Item>
          <Image
            className="d-block w-100"
            src={`${process.env.PUBLIC_URL}/images/poster2.webp`}
            alt="Пепероні-піца з розплавленим сиром"
          />
          <Carousel.Caption className="PosterBlock">
            <div className="Poster__title"><h3>М’ясна піца з пепероні</h3></div>
            <div className="Poster__descr">
              <p>Соковита начинка, розплавлений сир та золотиста скоринка</p>
            </div>
            <Button className="Poster__btn" variant="light" onClick={scrollToMenu}>
              Переглянути меню
            </Button>
          </Carousel.Caption>
        </Carousel.Item>
      </Carousel>
    </Container>
  );
}

export default Poster;
