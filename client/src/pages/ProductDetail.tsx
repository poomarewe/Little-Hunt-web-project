import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { money, useResource } from '../api';
import { useInstantCartAdd } from '../cart-add';
import { LoadState, ProductImage } from '../components';
import type { Product } from '../types';
import { useSession } from '../session';
import { Icon } from '../design';
import { setPageMetadata } from '../metadata';

export function ProductDetail() {
  const { id } = useParams(),
    resource = useResource<Product>(`/products/${id}`),
    session = useSession(),
    navigate = useNavigate();
  const add = useInstantCartAdd();
  const [quantity, setQuantity] = useState(1);
  useEffect(() => setQuantity(1), [id]);
  const product = resource.data;
  useEffect(() => {
    if (!product) return;
    const description = product.description
      .split(/\n\s*\nPhoto by /)[0]
      .replace(/\s+/g, ' ')
      .trim();
    setPageMetadata(
      `${product.name} | little haunt`,
      description.slice(0, 160) ||
        `Discover ${product.name} by ${product.brandName} at little haunt.`,
      `/products/${product.id}`,
      true,
      product.imageUrl || undefined,
    );
  }, [product]);
  const rawDescription = product?.description || '';
  const creditStart = rawDescription.search(/\n\s*\n(?=Photo by [^\n]+ on Unsplash\.)/);
  const description = creditStart >= 0 ? rawDescription.slice(0, creditStart) : rawDescription;
  const photoCredit = creditStart >= 0 ? rawDescription.slice(creditStart).trim() : '';
  return (
    <section className="content product-detail-page">
      <LoadState {...resource} retry={resource.refresh}>
        {product && (
          <div className="detail-grid">
            <div className="detail-gallery">
              <div className="detail-image">
                <ProductImage url={product.imageUrl} name={product.name} />
              </div>
            </div>
            <div className="detail-copy">
              <p className="detail-kicker">
                {[product.brandName, product.typeName].filter(Boolean).join(' · ')}
              </p>
              <h1>{product.name}</h1>
              <p className="price">{money(product.price)}</p>
              {session.user?.role === 'admin' ? (
                <Link className="button detail-purchase" to={`/admin/products/${id}`}>
                  Edit product
                </Link>
              ) : (
                <div className="buy-actions">
                  <label htmlFor="product-quantity">Quantity</label>
                  <div className="detail-quantity">
                    <button
                      type="button"
                      className="secondary"
                      aria-label="Decrease quantity"
                      disabled={quantity <= 1}
                      onClick={() => setQuantity(Math.max(1, quantity - 1))}
                    >
                      −
                    </button>
                    <input
                      id="product-quantity"
                      type="number"
                      min="1"
                      max="999"
                      value={quantity}
                      onChange={(e) => setQuantity(Number(e.target.value))}
                    />
                    <button
                      type="button"
                      className="secondary"
                      aria-label="Increase quantity"
                      disabled={quantity >= 999}
                      onClick={() => setQuantity(Math.min(999, quantity + 1))}
                    >
                      +
                    </button>
                  </div>
                  <button
                    className="detail-purchase"
                    disabled={
                      session.loading ||
                      !Number.isInteger(quantity) ||
                      quantity < 1 ||
                      quantity > 999
                    }
                    onClick={() => {
                      if (!session.user) {
                        navigate('/login');
                        return;
                      }
                      add(product, quantity);
                    }}
                  >
                    Add to cart
                  </button>
                </div>
              )}
              <div className="detail-service">
                <Icon name="bag" />
                <p>Review your items and total in your cart before placing an order.</p>
              </div>
              <div className="detail-accordions">
                <details open>
                  <summary>
                    Product description
                    <Icon name="plus" />
                  </summary>
                  <div className="detail-accordion-body description-text">
                    {description || 'No description available.'}
                  </div>
                </details>
                <details>
                  <summary>
                    Product details
                    <Icon name="plus" />
                  </summary>
                  <dl className="detail-accordion-body detail-specs">
                    <div>
                      <dt>Brand</dt>
                      <dd>{product.brandName}</dd>
                    </div>
                    <div>
                      <dt>Category</dt>
                      <dd>{product.typeName}</dd>
                    </div>
                    <div>
                      <dt>SKU</dt>
                      <dd>{product.sku}</dd>
                    </div>
                  </dl>
                </details>
                <details>
                  <summary>
                    Ordering
                    <Icon name="plus" />
                  </summary>
                  <p className="detail-accordion-body">
                    Choose a quantity and add this item to your cart. Sign in to review your cart
                    and confirm your order. You can track your order from the Orders page.
                  </p>
                </details>
                {photoCredit && (
                  <details>
                    <summary>
                      Photo credits
                      <Icon name="plus" />
                    </summary>
                    <p className="detail-accordion-body description-text">{photoCredit}</p>
                  </details>
                )}
              </div>
              <Link className="detail-continue" to="/home">
                Explore more products <Icon name="arrow" />
              </Link>
            </div>
          </div>
        )}
      </LoadState>
    </section>
  );
}
