import { Link } from 'react-router-dom';
export default function ShopFooter({
  className = 'site-footer',
}: {
  className?: string;
}) {
  return (
    <footer className={className}>
      <div className="footer-brand">
        <Link to="/home">little haunt</Link>
        <span>Little joys, every day.</span>
      </div>
      <nav aria-label="Footer navigation">
        <Link to="/policy">Policy</Link>
        <Link to="/guidelines">Guidelines</Link>
      </nav>
    </footer>
  );
}
