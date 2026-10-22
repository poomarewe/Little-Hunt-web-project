import { imageLimitMB, imageLimitBytes } from './upload-limits';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, json, useAction } from './api';
import { Notice, ProductImage } from './components';
import { Icon } from './design';
import { useConfirmation } from './confirmation';
import type { Product, Lookup } from './types';
export function AdminProductForm({
  product,
  brands,
  types,
  refreshLookups,
}: {
  product?: Product;
  brands: Lookup[];
  types: Lookup[];
  refreshLookups: () => void;
}) {
  const navigate = useNavigate();
  const action = useAction(),
    lookupAction = useAction();
  const { confirm, confirmationDialog } = useConfirmation();
  const savedId = useRef(product?.id);
  const fileInput = useRef<HTMLInputElement>(null);
  const initial = {
    sku: product?.sku || `LH-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
    name: product?.name || '',
    price: product?.price || '',
    brandId: product?.brandId || '',
    typeId: product?.typeId || '',
    description: product?.description || '',
  };
  const [values, setValues] = useState(initial);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [dirty, setDirty] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState('');
  const [fileError, setFileError] = useState('');
  const [partial, setPartial] = useState(false);
  const [adding, setAdding] = useState<'brandId' | 'typeId' | null>(null);
  const [lookupName, setLookupName] = useState('');
  const [created, setCreated] = useState<{ brandId: Lookup[]; typeId: Lookup[] }>({
    brandId: [],
    typeId: [],
  });
  const options = {
    brandId: [...brands, ...created.brandId.filter((x) => !brands.some((b) => b.id === x.id))],
    typeId: [...types, ...created.typeId.filter((x) => !types.some((t) => t.id === x.id))],
  };
  const errors: Record<string, string> = {
    sku: values.sku.trim() ? '' : 'Enter a product code.',
    name: values.name.trim() ? '' : 'Enter a product name.',
    price:
      values.price.trim() !== '' &&
      Number.isFinite(Number(values.price)) &&
      Number(values.price) >= 0 &&
      Number(values.price) <= 9999999999.99 &&
      /^\d+(\.\d{1,2})?$/.test(values.price)
        ? ''
        : 'Enter a price of 0 or more, with up to 2 decimals.',
    brandId: values.brandId ? '' : 'Choose or add a brand.',
    typeId: values.typeId ? '' : 'Choose or add a category.',
  };
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );
  useEffect(() => {
    if (!dirty) return;
    function guardNavigation(event: MouseEvent) {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
        return;
      const link = (event.target as Element).closest?.('a[href]') as HTMLAnchorElement | null;
      if (!link || link.target === '_blank' || link.hasAttribute('download')) return;
      const url = new URL(link.href);
      if (
        url.origin !== window.location.origin ||
        (url.pathname === window.location.pathname && url.search === window.location.search)
      )
        return;
      event.preventDefault();
      event.stopPropagation();
      void confirm({
        title: 'Leave without saving?',
        message: 'Your unsaved edits and selected photo will be lost.',
        confirmLabel: 'Leave page',
        danger: true,
      }).then((accepted) => {
        if (accepted) navigate(url.pathname + url.search + url.hash);
      });
    }
    document.addEventListener('click', guardNavigation, true);
    return () => document.removeEventListener('click', guardNavigation, true);
  }, [dirty, confirm, navigate]);
  function change(key: keyof typeof values, value: string) {
    setValues((v) => ({ ...v, [key]: value }));
    setTouched((t) => ({ ...t, [key]: true }));
    setDirty(true);
  }
  function inputProps(key: keyof typeof values) {
    return {
      value: values[key],
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
        change(key, e.target.value),
      onBlur: () => setTouched((t) => ({ ...t, [key]: true })),
      'aria-invalid': !!(touched[key] && errors[key]),
      'aria-describedby': touched[key] && errors[key] ? `product-${key}-error` : undefined,
    };
  }
  const error = (key: string) =>
    touched[key] && errors[key] ? (
      <span className="admin-field-error" id={`product-${key}-error`}>
        {errors[key]}
      </span>
    ) : null;
  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setTouched({ sku: true, name: true, price: true, brandId: true, typeId: true });
    const invalid = Object.keys(errors).find((key) => errors[key]);
    if (invalid || fileError) {
      e.currentTarget
        .querySelector<HTMLElement>(invalid ? `[name="${invalid}"]` : '[name="file"]')
        ?.focus();
      return;
    }
    void action.run(async () => {
      const saved = await api<Product>(
        savedId.current ? `/products/${savedId.current}` : '/products',
        json(savedId.current ? 'PUT' : 'POST', {
          ...values,
          sku: values.sku.trim(),
          name: values.name.trim(),
          price: Number(values.price),
        }),
      );
      savedId.current = saved.id;
      if (file) {
        const data = new FormData();
        data.append('file', file);
        try {
          await api(`/products/${saved.id}/image`, { method: 'POST', body: data });
        } catch {
          setPartial(true);
          throw new Error(
            'Product details were saved, but the photo was not uploaded. Keep this form open and save again to retry.',
          );
        }
      }
      setDirty(false);
      navigate('/admin/products', { state: { productSaved: true } });
    }, 'Product saved.');
  }
  async function addLookup() {
    const name = lookupName.trim();
    if (!adding || !name) return;
    const key = adding;
    const existing = options[key].find((o) => o.name.toLowerCase() === name.toLowerCase());
    if (existing) {
      change(key, existing.id);
      setAdding(null);
      setLookupName('');
      return;
    }
    void lookupAction.run(async () => {
      const item = await api<Lookup>(
        key === 'brandId' ? '/brands' : '/product-types',
        json('POST', { name }),
      );
      setCreated((c) => ({ ...c, [key]: [...c[key], item] }));
      change(key, item.id);
      setAdding(null);
      setLookupName('');
      refreshLookups();
    }, 'Added and selected.');
  }
  return (
    <form className="admin-editor" onSubmit={save} noValidate>
      {confirmationDialog}
      <Notice {...action} />
      <Notice {...lookupAction} />
      {partial && (
        <p className="admin-save-note" role="status">
          Details saved. The photo still needs uploading; saving again updates the same product.
        </p>
      )}
      <fieldset disabled={action.busy} className="admin-editor-fields">
        <div className="admin-product-layout">
          <section className="panel">
            <h2>Product details</h2>
            <p className="form-section-note">
              Name, price, brand and category are required. The product code is ready to use.
            </p>
            <div className="admin-form-grid">
              <label className="admin-field-wide">
                Product name
                <input name="name" maxLength={150} required {...inputProps('name')} />
                {error('name')}
              </label>
              <label>
                Price (THB)
                <input name="price" inputMode="decimal" required {...inputProps('price')} />
                {error('price')}
              </label>
              <label>
                Product code (SKU)
                <input name="sku" maxLength={40} required {...inputProps('sku')} />
                {error('sku')}
              </label>
              {(['brandId', 'typeId'] as const).map((key) => (
                <div className="admin-lookup" key={key}>
                  <label>
                    {key === 'brandId' ? 'Brand' : 'Category'}
                    <select
                      name={key}
                      value={values[key]}
                      aria-invalid={!!(touched[key] && errors[key])}
                      aria-describedby={
                        touched[key] && errors[key] ? `product-${key}-error` : undefined
                      }
                      onChange={(e) => {
                        if (e.target.value === '__new__') {
                          setAdding(key);
                          setLookupName('');
                        } else change(key, e.target.value);
                      }}
                    >
                      <option value="">
                        Choose {key === 'brandId' ? 'a brand' : 'a category'}
                      </option>
                      {options[key].map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.name}
                        </option>
                      ))}
                      <option value="__new__">
                        + Add new {key === 'brandId' ? 'brand' : 'category'}
                      </option>
                    </select>
                    {error(key)}
                  </label>
                  {adding === key && (
                    <div className="admin-inline-create">
                      <label>
                        New {key === 'brandId' ? 'brand' : 'category'}
                        <input
                          autoFocus
                          maxLength={100}
                          value={lookupName}
                          onChange={(e) => setLookupName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              void addLookup();
                            }
                            if (e.key === 'Escape') setAdding(null);
                          }}
                        />
                      </label>
                      <div>
                        <button
                          type="button"
                          className="secondary"
                          disabled={!lookupName.trim() || lookupAction.busy}
                          onClick={() => void addLookup()}
                        >
                          {lookupAction.busy ? 'Adding…' : 'Add & select'}
                        </button>
                        <button
                          type="button"
                          className="text-button"
                          onClick={() => setAdding(null)}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
            <label>
              Description <span className="muted">Optional</span>
              <textarea
                name="description"
                rows={5}
                maxLength={3000}
                {...inputProps('description')}
              />
            </label>
          </section>
          <aside className="panel admin-photo-panel">
            <h2>Product photo</h2>
            <p className="form-section-note">Choose a photo now. It saves with the product.</p>
            <button
              type="button"
              className="admin-photo-preview"
              aria-label="Choose product photo"
              onClick={() => fileInput.current?.click()}
            >
              {preview || product?.imageUrl ? (
                <ProductImage
                  url={preview || product?.imageUrl || null}
                  name="Product photo preview"
                />
              ) : (
                <div>
                  <Icon name="plus" />
                  <p>No photo selected</p>
                </div>
              )}
            </button>
            <label>
              Choose or replace photo
              <input
                ref={fileInput}
                name="file"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                aria-invalid={!!fileError}
                aria-describedby="product-photo-help"
                onChange={(e) => {
                  const selected = e.target.files?.[0];
                  if (!selected) return;
                  if (
                    !['image/jpeg', 'image/png', 'image/webp'].includes(selected.type) ||
                    selected.size > imageLimitBytes
                  ) {
                    setFileError(`Choose a JPEG, PNG or WebP image up to ${imageLimitMB} MB.`);
                    e.target.value = '';
                    return;
                  }
                  setFileError('');
                  setFile(selected);
                  setPreview(URL.createObjectURL(selected));
                  setDirty(true);
                }}
              />
            </label>
            <p id="product-photo-help" className={fileError ? 'admin-field-error' : 'muted small'}>
              {fileError || `JPEG, PNG or WebP · Up to ${imageLimitMB} MB. Optional.`}
            </p>
            {file && (
              <button
                type="button"
                className="text-button"
                onClick={() => {
                  setFile(null);
                  setPreview('');
                  setFileError('');
                  if (fileInput.current) fileInput.current.value = '';
                  setPartial(false);
                }}
              >
                Undo photo selection
              </button>
            )}
          </aside>
        </div>
      </fieldset>
      <div className="admin-save-bar">
        <span role="status">
          {action.busy
            ? 'Saving product…'
            : partial
              ? 'Photo upload pending'
              : dirty
                ? 'Unsaved changes'
                : product
                  ? 'Ready to edit'
                  : 'New product'}
        </span>
        <div>
          <button
            type="button"
            className="secondary"
            disabled={action.busy}
            onClick={async () => {
              if (
                !dirty ||
                (await confirm({
                  title: 'Discard unsaved changes?',
                  message: 'Your unsaved edits and photo selection will be lost.',
                  confirmLabel: 'Discard changes',
                  danger: true,
                }))
              )
                navigate('/admin/products');
            }}
          >
            Cancel
          </button>
          <button type="submit" disabled={action.busy || lookupAction.busy || !!adding}>
            {action.busy ? 'Saving…' : partial ? 'Retry save & photo' : 'Save product'}
          </button>
        </div>
      </div>
    </form>
  );
}
