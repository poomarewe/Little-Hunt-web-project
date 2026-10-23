import { Link } from 'react-router-dom';

const information = {
  policy: {
    title: 'Shop policy',
    introduction: 'A few things to know before placing an order with little haunt.',
    sections: [
      {
        title: 'Products & prices',
        text: 'Prices are shown in Thai baht (THB). Read the product description and check the quantity and total in your cart before confirming your order.',
      },
      {
        title: 'Orders & payment',
        text: 'Sign in to place an order. Confirming your cart creates an order; no online payment is collected through this checkout. You can review your order details and status on the Orders page.',
      },
      {
        title: 'Delivery, changes & returns',
        text: 'Delivery timing, cancellation eligibility, and return or refund terms are not specified on this site. Confirm these details with the shop before placing an order if they affect your purchase.',
      },
      {
        title: 'Your account',
        text: 'Keep your account details accurate and your password private. Sign out after using a shared device, and avoid including sensitive information in order notes.',
      },
    ],
  },
  guidelines: {
    title: 'Shopping guidelines',
    introduction: 'From finding a little favorite to reviewing your order.',
    sections: [
      {
        title: '01 · Find your favorite',
        text: 'Browse the shop or use search, brand, and category filters. Open a product to see its description, price, and details.',
      },
      {
        title: '02 · Add to your cart',
        text: 'On a computer, hover over a product and select the bag icon to add one item. The icon is also available using keyboard focus and on touch screens. For a different quantity, open the product page first. Sign in when prompted.',
      },
      {
        title: '03 · Review & confirm',
        text: 'Open your cart to adjust quantities or remove items. Check the total and any order notes, then confirm when you are ready to place the order.',
      },
      {
        title: '04 · Follow your order',
        text: 'Visit Orders to view your order history, open an order, and check its current status. If an action fails, read the message on screen and try again.',
      },
    ],
  },
};

export function ShopInformation({ kind }: { kind: keyof typeof information }) {
  const page = information[kind];
  return (
    <section className="content shop-information" aria-labelledby="information-title">
      <Link className="back-link" to="/home">Back to shop</Link>
      <header>
        <h1 id="information-title">{page.title}</h1>
        <p>{page.introduction}</p>
      </header>
      {page.sections.map((section) => (
        <section className="information-section" key={section.title}>
          <h2>{section.title}</h2>
          <p>{section.text}</p>
        </section>
      ))}
      <Link className="back-link" to={kind === 'policy' ? '/guidelines' : '/policy'}>
        {kind === 'policy' ? 'Read the shopping guidelines' : 'Read the shop policy'} →
      </Link>
    </section>
  );
}
