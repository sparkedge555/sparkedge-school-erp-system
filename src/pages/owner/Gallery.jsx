import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';
import { GalleryService } from '../../services/galleryService';
import { GALLERY_TAGS } from '../../utils/constants';
import Loader from '../../components/Loader';
import {
  GalleryIcon, PlusIcon, EditIcon, TrashIcon, PublishIcon, CheckCircleIcon,
  LinkIcon, GuideIcon, AlertIcon,
} from '../../components/icons/Icons';

const EMPTY_FORM = { title: '', tag: GALLERY_TAGS[0], imageUrl: '', status: 'draft' };

export default function OwnerGallery() {
  const { currentUser, hasPermission } = useAuth();
  const allowed = hasPermission('MANAGE_GALLERY');

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [editingPrevStatus, setEditingPrevStatus] = useState(null);
  const [previewBroken, setPreviewBroken] = useState(false);

  const load = () => GalleryService.list()
    .then(setItems)
    .catch(() => setItems([]))
    .finally(() => setLoading(false));
  useEffect(() => { load(); }, []);

  const resetForm = () => {
    setForm(EMPTY_FORM);
    setEditingId(null);
    setEditingPrevStatus(null);
    setPreviewBroken(false);
  };

  const startEdit = (photo) => {
    setForm({
      title: photo.title || '',
      tag: photo.tag || GALLERY_TAGS[0],
      imageUrl: photo.imageUrl || '',
      status: photo.status || 'draft',
    });
    setEditingId(photo.id);
    setEditingPrevStatus(photo.status || 'draft');
    setPreviewBroken(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = async (e, publish) => {
    e.preventDefault();
    if (!form.title.trim()) { toast.error('Give the photo a title first'); return; }
    if (!form.imageUrl.trim()) { toast.error('Paste an image link first — see the guide below for how to get one'); return; }
    setSaving(true);
    try {
      const payload = {
        title: form.title.trim(),
        tag: form.tag,
        imageUrl: form.imageUrl.trim(),
        status: publish ? 'published' : (form.status === 'published' ? 'published' : 'draft'),
      };
      if (editingId) {
        await GalleryService.update(editingId, payload, editingPrevStatus);
        toast.success(publish ? 'Photo published' : 'Photo updated');
      } else {
        await GalleryService.create(payload, currentUser.uid);
        toast.success(publish ? 'Photo published' : 'Saved as draft');
      }
      resetForm();
      load();
    } catch (err) {
      toast.error(err.message || 'Could not save photo');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (photo) => {
    const next = photo.status === 'published' ? 'draft' : 'published';
    await GalleryService.setStatus(photo.id, next);
    toast.success(next === 'published' ? 'Photo published' : 'Unpublished — no longer visible on /gallery');
    load();
  };

  const handleRemove = async (id) => {
    if (!window.confirm('Delete this photo? This cannot be undone.')) return;
    await GalleryService.remove(id);
    if (editingId === id) resetForm();
    setItems((prev) => prev.filter((p) => p.id !== id));
  };

  if (!allowed) {
    return (
      <div className="card">
        <h3><GalleryIcon size={17} /> Gallery</h3>
        <p className="muted">You don't have permission to manage the gallery. Ask the owner to grant this from Staff Permissions.</p>
      </div>
    );
  }

  if (loading) return <Loader label="Loading gallery photos..." />;

  return (
    <div>
      <div className="card">
        <h3><PlusIcon size={17} /> {editingId ? 'Edit photo' : 'Add a photo'}</h3>
        <form onSubmit={(e) => handleSubmit(e, false)}>
          <div className="grid grid-2">
            <div className="form-group">
              <label>Title</label>
              <input
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g. Annual Sports Day 2026"
                required
              />
            </div>
            <div className="form-group">
              <label>Tag / category</label>
              <select value={form.tag} onChange={(e) => setForm({ ...form, tag: e.target.value })}>
                {GALLERY_TAGS.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
          </div>

          <div className="form-group">
            <label>Image link (paste a direct image URL — no file upload)</label>
            <input
              value={form.imageUrl}
              onChange={(e) => { setForm({ ...form, imageUrl: e.target.value }); setPreviewBroken(false); }}
              placeholder="https://... (must end in .jpg, .png, .webp etc — see guide below)"
            />
            <p className="faint" style={{ marginTop: 6, marginBottom: 0 }}>
              Recommended aspect ratio <strong>4:3</strong> (e.g. 1200×900px) so it fills the gallery tile
              nicely without odd cropping. Not sure how to get a link? See the step-by-step guide below.
            </p>
          </div>

          {form.imageUrl.trim() && (
            <div className="form-group">
              <label>Preview</label>
              {previewBroken ? (
                <div className="gallery-preview-broken">
                  <AlertIcon size={18} />
                  <span>Couldn't load an image from this link. Double-check it's a <em>direct</em> image link (see guide below), not a page that just shows the image.</span>
                </div>
              ) : (
                <img
                  src={form.imageUrl.trim()}
                  alt="Preview"
                  className="gallery-preview-img"
                  onError={() => setPreviewBroken(true)}
                  onLoad={() => setPreviewBroken(false)}
                />
              )}
            </div>
          )}

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 4 }}>
            <button className="btn secondary" type="submit" disabled={saving}>
              {editingId ? 'Save changes' : 'Save as draft'}
            </button>
            <button className="btn" type="button" disabled={saving} onClick={(e) => handleSubmit(e, true)}>
              <PublishIcon size={15} /> {form.status === 'published' && editingId ? 'Save & keep published' : 'Publish now'}
            </button>
            {editingId && (
              <button className="btn ghost" type="button" onClick={resetForm} disabled={saving}>
                Cancel edit
              </button>
            )}
          </div>
        </form>
      </div>

      <div className="card">
        <h3><GalleryIcon size={17} /> All photos</h3>
        {items.length === 0 ? (
          <p className="muted">No photos yet — add your first one above.</p>
        ) : (
          items.map((photo) => (
            <div className="list-item gallery-list-item" key={photo.id}>
              <div className="gallery-list-thumb">
                <img src={photo.imageUrl} alt={photo.title} onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} />
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <strong>{photo.title}</strong>{' '}
                <span className={`badge ${photo.status === 'published' ? 'success' : 'neutral'}`}>
                  {photo.status === 'published' ? <CheckCircleIcon size={12} /> : null}
                  {photo.status === 'published' ? 'Published' : 'Draft'}
                </span>
                <div className="muted" style={{ fontSize: 12 }}>{photo.tag}</div>
                <div className="faint" style={{ fontSize: 11.5, wordBreak: 'break-all' }}>{photo.imageUrl}</div>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button className="btn ghost" onClick={() => startEdit(photo)}><EditIcon size={14} /> Edit</button>
                <button className="btn ghost" onClick={() => handleToggleStatus(photo)}>
                  {photo.status === 'published' ? 'Unpublish' : 'Publish'}
                </button>
                <button className="btn danger" onClick={() => handleRemove(photo.id)}><TrashIcon size={14} /></button>
              </div>
            </div>
          ))
        )}
      </div>

      <GalleryGuide />
    </div>
  );
}

function GalleryGuide() {
  return (
    <div className="card">
      <h3><GuideIcon size={17} /> Guide: how to get an image link &amp; use it here</h3>
      <p className="muted" style={{ marginBottom: 14 }}>
        This gallery doesn't accept uploaded files — you paste a <strong>direct image link</strong> instead,
        and it appears on the public Gallery page as soon as you hit Publish. Follow the steps below to get one.
      </p>

      <div className="guide-step">
        <div className="num"><LinkIcon size={15} /></div>
        <div>
          <h4>1. What is a "direct image link"?</h4>
          <p>
            It's a URL that, when opened in a new browser tab on its own, shows <em>only the photo</em> —
            nothing else, no webpage around it — and the address usually ends in <code>.jpg</code>,
            <code>.jpeg</code>, <code>.png</code> or <code>.webp</code>. If opening the link shows a whole
            webpage (like an Instagram post or a Google Photos album page) instead of just the picture, it's
            <strong> not</strong> a direct link and won't display here.
          </p>
        </div>
      </div>

      <div className="guide-step">
        <div className="num"><GalleryIcon size={15} /></div>
        <div>
          <h4>2. Easiest way — a free image host</h4>
          <p>
            Use a free image-hosting site such as <strong>postimages.org</strong> or <strong>imgbb.com</strong>:
          </p>
          <ul style={{ margin: '6px 0 0 18px', lineHeight: 1.8 }}>
            <li>Open the site and upload your photo (drag & drop or "Choose file").</li>
            <li>After it uploads, look for a field labelled <strong>"Direct link"</strong> or <strong>"Direct Links"</strong>
              (not "HTML" or "BBCode" or "Viewer link" — those are different).</li>
            <li>Copy that direct link — it should end in <code>.jpg</code>/<code>.png</code>/<code>.webp</code>.</li>
            <li>Paste it into the "Image link" field above.</li>
          </ul>
        </div>
      </div>

      <div className="guide-step">
        <div className="num"><LinkIcon size={15} /></div>
        <div>
          <h4>3. Using Google Drive instead</h4>
          <p>
            If the photo is already in Google Drive: right-click it → <strong>Share</strong> → set access to
            "Anyone with the link" → copy the share link. That share link on its own <em>won't</em> work here —
            you need to convert it to a direct link. Take the file ID from the share link (the long code between
            <code>/d/</code> and <code>/view</code>) and paste it into this pattern:
          </p>
          <p style={{ background: 'var(--surface-2)', padding: '8px 12px', borderRadius: 8, fontSize: 13, wordBreak: 'break-all' }}>
            https://drive.google.com/uc?export=view&amp;id=<strong>YOUR_FILE_ID</strong>
          </p>
          <p>That resulting link is what you paste into the "Image link" field above.</p>
        </div>
      </div>

      <div className="guide-step">
        <div className="num"><CheckCircleIcon size={15} /></div>
        <div>
          <h4>4. Pasting the link here</h4>
          <p>
            Fill in a <strong>Title</strong> (shown under the photo, e.g. "Annual Sports Day 2026"), pick the
            <strong> Tag</strong> that matches what the photo shows (Campus, Classrooms, Sports & Activities, or
            Events — this controls which filter tab it shows up under), paste the link into
            <strong> Image link</strong>, and check the preview appears correctly below the field. Click
            <strong> Publish now</strong> to make it live immediately, or <strong>Save as draft</strong> to keep
            working on it privately first — drafts never appear on the public site.
          </p>
        </div>
      </div>

      <div className="guide-step">
        <div className="num"><AlertIcon size={15} /></div>
        <div>
          <h4>5. Recommended photo size &amp; aspect ratio</h4>
          <p>
            Use a roughly <strong>4:3</strong> aspect ratio image (e.g. <strong>1200×900px</strong> or
            <strong> 1600×1200px</strong>) — this matches the gallery tile shape, so nothing gets awkwardly
            cropped or squeezed. A perfectly square (1:1) photo also displays reasonably, but very tall/portrait
            or very wide/panoramic photos will get cropped at the sides or top/bottom in the tile.
          </p>
        </div>
      </div>
    </div>
  );
}
