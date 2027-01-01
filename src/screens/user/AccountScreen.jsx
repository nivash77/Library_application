import { useRef, useState } from 'react';
import { Camera, KeyRound, LogOut } from 'lucide-react';

import { ShelfLookup } from '../../components/ShelfLookup';
import { RoleChip } from '../../components/StatusChips';
import { useToast } from '../../components/Toast';
import { useApp } from '../../context/AppProvider';
import { initials, validatePassword, validateRequired } from '../../utils';

function resizeImage(file, maxSize = 256) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image'));
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

export function AccountScreen() {
  const toast = useToast();
  const { currentUser, changePassword, updateProfileImage, logout, loading } = useApp();

  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [errors, setErrors] = useState({});
  const fileRef = useRef(null);

  if (!currentUser) return null;

  const onChangePassword = async (e) => {
    e.preventDefault();
    const next = {};
    const oldErr = validateRequired(oldPassword, 'Old password');
    if (oldErr) next.oldPassword = oldErr;
    const newErr = validatePassword(newPassword);
    if (newErr) next.newPassword = newErr;
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    const message = await changePassword(oldPassword, newPassword);
    setOldPassword('');
    setNewPassword('');
    toast(message);
  };

  const onPickImage = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) { toast('Please choose an image file.'); return; }
    try {
      const dataUrl = await resizeImage(file);
      toast(await updateProfileImage(dataUrl));
    } catch (err) {
      toast(err?.message || 'Could not upload image.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="narrow stack">
      <section className="card profile-card">
        <div style={{ position: 'relative' }}>
          {currentUser.profileImage ? (
            <img src={currentUser.profileImage} alt="Profile" className="avatar avatar--lg" style={{ objectFit: 'cover' }} />
          ) : (
            <span className="avatar avatar--lg">{initials(currentUser.userName)}</span>
          )}
          <button type="button" className="icon-btn" title="Upload profile photo" aria-label="Upload profile photo"
            style={{ position: 'absolute', right: -6, bottom: -6, background: '#fff', border: '1px solid #d8e5e1' }}
            onClick={() => fileRef.current?.click()}>
            <Camera size={16} />
          </button>
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={onPickImage} />
        </div>
        <div>
          <h2>{currentUser.userName}</h2>
          <p className="muted">{currentUser.email}</p>
          <RoleChip role={currentUser.role} />
          <p className="muted" style={{ marginTop: 8, fontSize: 13 }}>Click the camera icon to upload a profile photo.</p>
        </div>
      </section>

      <ShelfLookup />

      <section className="card">
        <h2 className="card__title">
          <KeyRound size={18} /> Change password
        </h2>
        <form onSubmit={onChangePassword} noValidate>
          <div className="field">
            <label htmlFor="acc-old">Old password</label>
            <input id="acc-old" type="password" value={oldPassword} onChange={(e) => setOldPassword(e.target.value)} />
            {errors.oldPassword && <span className="field-error">{errors.oldPassword}</span>}
          </div>
          <div className="field">
            <label htmlFor="acc-new">New password</label>
            <input id="acc-new" type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
            {errors.newPassword && <span className="field-error">{errors.newPassword}</span>}
          </div>
          <button type="submit" className="btn btn--primary" disabled={loading}>
            Change password
          </button>
        </form>
      </section>

      <section className="card">
        <h2 className="card__title">Session</h2>
        <p className="muted">
          All data comes live from the Java backend API and the MongoDB database — nothing is stored in this browser except your login session.
        </p>
        <div className="row">
          <button type="button" className="btn btn--outline" onClick={logout}>
            <LogOut size={16} /> Logout
          </button>
        </div>
      </section>
    </div>
  );
}
