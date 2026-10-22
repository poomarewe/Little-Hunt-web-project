import { imageLimitMB, imageLimitBytes } from '../upload-limits';
import { ProfileAvatar } from '../ProfileAvatar';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, json, useAction } from '../api';
import { Notice } from '../components';
import { useSession } from '../session';
import type { Member } from '../types';
import { Icon, ShoppingIllustration } from '../design';

export function AuthPage({ register = false }: { register?: boolean }) {
  const action = useAction(),
    session = useSession(),
    navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  type Field = 'name' | 'email' | 'password' | 'confirmPassword';
  const [values, setValues] = useState<Record<Field, string>>({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  const [touched, setTouched] = useState<Partial<Record<Field, boolean>>>({});
  const errors: Record<Field, string> = {
    name: register && !values.name.trim() ? 'Enter your name.' : '',
    email: !values.email.trim()
      ? 'Enter your email address.'
      : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())
        ? 'Enter a valid email address.'
        : '',
    password: !values.password
      ? 'Enter your password.'
      : register && values.password.length < 8
        ? 'Use at least 8 characters.'
        : register && new TextEncoder().encode(values.password).length > 72
          ? 'Password must be 72 UTF-8 bytes or fewer.'
          : '',
    confirmPassword: !register
      ? ''
      : !values.confirmPassword
        ? 'Please confirm your password.'
        : values.password !== values.confirmPassword
          ? 'Passwords do not match.'
          : '',
  };
  function fieldProps(field: Field) {
    return {
      value: values[field],
      onChange: (event: React.ChangeEvent<HTMLInputElement>) => {
        setValues((current) => ({ ...current, [field]: event.target.value }));
        setTouched((current) => ({ ...current, [field]: true }));
      },
      onBlur: () => setTouched((current) => ({ ...current, [field]: true })),
      'aria-invalid': !!(touched[field] && errors[field]),
      'aria-describedby': touched[field] && errors[field] ? `auth-${field}-error` : undefined,
    };
  }
  function fieldError(field: Field) {
    return touched[field] && errors[field] ? (
      <p className="auth-field-error" id={`auth-${field}-error`} role="alert">
        {errors[field]}
      </p>
    ) : null;
  }
  useEffect(() => {
    if (session.user) navigate('/home', { replace: true });
  }, [session.user, navigate]);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setTouched({ name: register, email: true, password: true, confirmPassword: register });
    const invalidField = (Object.keys(errors) as Field[]).find((field) => errors[field]);
    if (invalidField) {
      event.currentTarget.querySelector<HTMLInputElement>(`[name="${invalidField}"]`)?.focus();
      return;
    }
    const data = {
      ...(register ? { name: form.get('name') } : {}),
      email: form.get('email'),
      password: form.get('password'),
    };
    void action.run(async () => {
      if (register) {
        await api('/auth/register', json('POST', data));
        navigate('/login?registered=1');
      } else {
        session.acceptUser(await api<Member>('/auth/login', json('POST', data)));
        navigate('/home');
      }
    });
  }
  return (
    <section className="auth-page" aria-label={register ? 'Sign up' : 'Sign in'}>
      <div className="auth-layout">
        <div className="auth-form-side">
          <div className="auth-topline">
            <Link className="auth-back" to="/home" aria-label="Back to home">
              <Icon name="arrowLeft" />
            </Link>
            <p>
              {register ? 'Already have an account? ' : 'New here? '}
              <Link to={register ? '/login' : '/register'}>{register ? 'Sign in' : 'Sign up'}</Link>
            </p>
          </div>
          <form className="auth-form" onSubmit={submit} noValidate>
            <p className="auth-kicker">LITTLE HAUNT / YOUR ACCOUNT</p>
            <h1>{register ? 'Create your account' : 'Welcome back'}</h1>
            <p className="auth-subtitle">
              {register
                ? 'Make room for your next favorite find.'
                : 'Sign in to discover your next favorite find.'}
            </p>
            <Notice error={action.error} />
            {!register && new URLSearchParams(location.search).has('registered') && (
              <Notice success="Account created. Please sign in." />
            )}
            {register && (
              <div className="auth-field">
                <label className="sr-only" htmlFor="auth-name">
                  Name
                </label>
                <Icon name="user" />
                <input
                  id="auth-name"
                  name="name"
                  {...fieldProps('name')}
                  placeholder="Your name"
                  autoComplete="name"
                  maxLength={100}
                  required
                />
              </div>
            )}
            {register && fieldError('name')}
            <div className="auth-field">
              <label className="sr-only" htmlFor="auth-email">
                Email
              </label>
              <Icon name="mail" />
              <input
                id="auth-email"
                name="email"
                {...fieldProps('email')}
                placeholder="Email"
                type="email"
                autoComplete="email"
                required
                maxLength={254}
              />
            </div>
            {fieldError('email')}
            <div className="auth-field">
              <label className="sr-only" htmlFor="auth-password">
                Password
              </label>
              <Icon name="lock" />
              <input
                id="auth-password"
                name="password"
                {...fieldProps('password')}
                placeholder="Password"
                type={showPassword ? 'text' : 'password'}
                minLength={register ? 8 : 1}
                maxLength={register ? 72 : 200}
                autoComplete={register ? 'new-password' : 'current-password'}
                required
              />
              <button
                className="password-toggle"
                type="button"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
                onClick={() => setShowPassword(!showPassword)}
              >
                <Icon name={showPassword ? 'eyeOff' : 'eye'} />
              </button>
            </div>
            {fieldError('password')}
            {register && (
              <>
                <p className="auth-password-hint">
                  <Icon name="check" /> Use at least 8 characters.
                </p>
                <div className="auth-field">
                  <label className="sr-only" htmlFor="auth-confirm">
                    Confirm password
                  </label>
                  <Icon name="lock" />
                  <input
                    id="auth-confirm"
                    name="confirmPassword"
                    {...fieldProps('confirmPassword')}
                    placeholder="Confirm password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    maxLength={72}
                  />
                </div>
                {fieldError('confirmPassword')}
              </>
            )}
            <button className="auth-submit" disabled={action.busy}>
              {action.busy ? 'Working…' : register ? 'Sign up' : 'Sign in'}
              <span>
                <Icon name="arrow" />
              </span>
            </button>
            <p className="auth-form-note">One account. All your favorite finds.</p>
          </form>
          <div className="auth-language">
            <span>EN</span> English <span className="auth-language-dot" /> little haunt
          </div>
        </div>
        <aside className="auth-art" aria-hidden="true">
          <div className="auth-art-ribbon" />
          <ShoppingIllustration />
        </aside>
      </div>
    </section>
  );
}
export function Profile() {
  const { user, logout, saveName, updatePhotoUrl } = useSession(),
    action = useAction(),
    photo = useAction(),
    signOut = useAction(),
    navigate = useNavigate();
  const [name, setName] = useState(user?.name || '');
  const [preview, setPreview] = useState('');
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );
  useEffect(() => setName(user?.name || ''), [user?.name]);
  return (
    <section className="content narrow secondary-page profile-page">
      <div className="profile-page-heading">
        <div>
          <p className="eyebrow">YOUR ACCOUNT</p>
          <h1>Your profile</h1>
        </div>
      </div>
      <div className="profile-dashboard">
        <aside className="profile-overview">
          <div className="profile-summary">
            <ProfileAvatar
              seed={user?.id || 'little-haunt'}
              url={preview || user?.photoUrl}
              preview={!!preview}
            />
            <div>
              <p className="profile-role">{user?.role === 'admin' ? 'Administrator' : 'Member'}</p>
              <h2>{user?.name}</h2>
              <p>{user?.email}</p>
            </div>
          </div>
          {preview && <p className="profile-preview-note">Photo preview · Not saved yet</p>}
          <nav className="profile-account-links" aria-label="Account shortcuts">
            <a href="#profile-information">
              Personal information <Icon name="chevron" />
            </a>
            <a href="#profile-photo">
              Profile photo <Icon name="chevron" />
            </a>
            <Link to="/orders">
              Order history <Icon name="arrow" />
            </Link>
            {user?.role === 'admin' ? (
              <>
                <Link to="/admin/products">
                  Manage products <Icon name="arrow" />
                </Link>
                <Link to="/admin/members">
                  Manage members <Icon name="arrow" />
                </Link>
              </>
            ) : (
              <Link to="/cart">
                Shopping cart <Icon name="arrow" />
              </Link>
            )}
          </nav>
        </aside>
        <div className="profile-settings">
          <div className="panel profile-panel">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void action.run(async () => {
                  await saveName(name);
                }, 'Profile saved.');
              }}
            >
              <Notice {...action} />
              <h2 className="form-section-title" id="profile-information">
                Personal information
              </h2>
              <p className="form-section-note">Update the name shown on your account.</p>
              <label>
                Name
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  maxLength={100}
                />
              </label>
              <button disabled={action.busy}>{action.busy ? 'Saving…' : 'Save profile'}</button>
            </form>
            <hr />
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const form = e.currentTarget;
                const data = new FormData(form);
                void photo.run(async () => {
                  try {
                    const uploaded = await api<{ url: string }>('/members/me/photo', {
                      method: 'POST',
                      body: data,
                    });
                    updatePhotoUrl(uploaded.url);
                    setPreview('');
                    form.reset();
                  } catch (error) {
                    setPreview('');
                    throw error;
                  }
                }, 'Photo updated.');
              }}
            >
              <h2 className="form-section-title" id="profile-photo">
                Profile photo
              </h2>
              <p className="form-section-note">
                Upload your own photo, or keep your sepia Cameo avatar.
              </p>
              <Notice {...photo} />
              <label>
                Profile photo{' '}
                <span className="muted small">JPEG / PNG / WebP up to {imageLimitMB} MB</span>
                <input
                  type="file"
                  name="file"
                  accept="image/jpeg,image/png,image/webp"
                  required
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (
                      file &&
                      ['image/jpeg', 'image/png', 'image/webp'].includes(file.type) &&
                      file.size <= imageLimitBytes
                    )
                      setPreview(URL.createObjectURL(file));
                    else setPreview('');
                  }}
                />
              </label>
              <button className="secondary" disabled={photo.busy}>
                Upload photo
              </button>
            </form>
          </div>
          <Notice error={signOut.error} />
          <section className="danger-zone profile-danger-zone" aria-label="Account session">
            <div className="danger-zone-copy">
              <h3>Sign out</h3>
              <p>End your session on this device. Sign in again to access your account.</p>
            </div>
            <button
              className="danger"
              disabled={signOut.busy}
              onClick={() =>
                void signOut.run(async () => {
                  await logout();
                  navigate('/home');
                })
              }
            >
              <Icon name="logout" />
              Sign out
            </button>
          </section>
        </div>
      </div>
    </section>
  );
}
