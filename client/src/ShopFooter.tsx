import { Link } from 'react-router-dom';
export default function ShopFooter({
  accountHref,
  className = 'site-footer',
}: {
  accountHref: string;
  className?: string;
}) {
  return (
    <footer className={className}>
      <div className="footer-brand">
        <Link to="/home">little haunt</Link>
        <span>Little joys, every day.</span>
      </div>
      <nav aria-label="Footer navigation">
        <Link to="/home">Shop</Link>
        <Link to={accountHref}>Account</Link>
      </nav>
    </footer>
  );
}
