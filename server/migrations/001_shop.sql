CREATE TABLE members (
  id uuid PRIMARY KEY, email text NOT NULL UNIQUE CHECK (email = lower(email)),
  name text NOT NULL, password_hash text NOT NULL,
  role text NOT NULL DEFAULT 'member' CHECK (role IN ('member','admin')),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','suspended')),
  photo_url text, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE brands (id uuid PRIMARY KEY, name text NOT NULL UNIQUE);
CREATE TABLE product_types (id uuid PRIMARY KEY, name text NOT NULL UNIQUE);
CREATE TABLE products (
  id uuid PRIMARY KEY, sku text NOT NULL UNIQUE, name text NOT NULL, description text NOT NULL DEFAULT '',
  price numeric(12,2) NOT NULL CHECK (price >= 0), brand_id uuid NOT NULL REFERENCES brands(id),
  type_id uuid NOT NULL REFERENCES product_types(id), image_url text,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE carts (
  id uuid PRIMARY KEY, member_id uuid NOT NULL REFERENCES members(id),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','confirmed')),
  created_at timestamptz NOT NULL DEFAULT now(), confirmed_at timestamptz,
  CHECK ((status = 'draft' AND confirmed_at IS NULL) OR (status = 'confirmed' AND confirmed_at IS NOT NULL))
);
CREATE UNIQUE INDEX one_draft_per_member ON carts(member_id) WHERE status = 'draft';
CREATE INDEX member_orders ON carts(member_id, confirmed_at DESC);
CREATE TABLE cart_items (
  cart_id uuid NOT NULL REFERENCES carts(id) ON DELETE CASCADE, product_id uuid NOT NULL REFERENCES products(id),
  quantity integer NOT NULL CHECK (quantity BETWEEN 1 AND 999),
  unit_price numeric(12,2) CHECK (unit_price >= 0), product_name text,
  PRIMARY KEY(cart_id,product_id)
);
CREATE TABLE auth_sessions (
  id uuid PRIMARY KEY, member_id uuid NOT NULL REFERENCES members(id),
  expires_at timestamptz NOT NULL, revoked_at timestamptz
);
CREATE INDEX session_member ON auth_sessions(member_id);

-- Protect confirmed purchases even if an accidental write bypasses a route.
CREATE FUNCTION guard_purchase() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_TABLE_NAME = 'carts' THEN
    IF OLD.status = 'confirmed' THEN RAISE EXCEPTION 'Confirmed purchases are immutable' USING ERRCODE = '23514'; END IF;
  ELSE
    IF TG_OP <> 'INSERT' AND EXISTS (SELECT 1 FROM carts WHERE id = OLD.cart_id AND status = 'confirmed') THEN
      RAISE EXCEPTION 'Confirmed purchases are immutable' USING ERRCODE = '23514';
    END IF;
    IF TG_OP <> 'DELETE' AND EXISTS (SELECT 1 FROM carts WHERE id = NEW.cart_id AND status = 'confirmed') THEN
      RAISE EXCEPTION 'Confirmed purchases are immutable' USING ERRCODE = '23514';
    END IF;
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER immutable_order BEFORE UPDATE OR DELETE ON carts FOR EACH ROW EXECUTE FUNCTION guard_purchase();
CREATE TRIGGER immutable_order_items BEFORE INSERT OR UPDATE OR DELETE ON cart_items FOR EACH ROW EXECUTE FUNCTION guard_purchase();

ALTER TABLE members ENABLE ROW LEVEL SECURITY;
ALTER TABLE brands ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE carts ENABLE ROW LEVEL SECURITY;
ALTER TABLE cart_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE auth_sessions ENABLE ROW LEVEL SECURITY;
