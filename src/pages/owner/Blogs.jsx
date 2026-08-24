import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';
import { BlogService, slugify, parseTags } from '../../services/blogService';
import Loader from '../../components/Loader';
import {
  BookIcon, PlusIcon, EditIcon, TrashIcon, PublishIcon, CheckCircleIcon,
} from '../../components/icons/Icons';

const EMPTY_FORM = {
  title: '',
  slug: '',
  slugTouched: false, // once the owner hand-edits the slug, stop auto-deriving it from the title
  excerpt: '',
  content: '',
  tags: '',
  coverImage: '',
  metaTitle: '',
  metaDescription: '',
  status: 'draft',
};

export default function Blogs() {
  const { currentUser, profile, hasPermission } = useAuth();
  const allowed = hasPermission('MANAGE_BLOG');

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [editingPrevStatus, setEditingPrevStatus] = useState(null);

  const load = () => BlogService.list()
    .then(setItems)
    .catch(() => setItems([]))
    .finally(() => setLoading(false));
  useEffect(() => { load(); }, []);

  const resetForm = () => {
    setForm(EMPTY_FORM);
    setEditingId(null);
    setEditingPrevStatus(null);
  };

  const startEdit = (post) => {
    setForm({
      title: post.title || '',
      slug: post.slug || '',
      slugTouched: true,
      excerpt: post.excerpt || '',
      content: post.content || '',
      tags: (post.tags || []).join(', '),
      coverImage: post.coverImage || '',
      metaTitle: post.metaTitle || '',
      metaDescription: post.metaDescription || '',
      status: post.status || 'draft',
    });
    setEditingId(post.id);
    setEditingPrevStatus(post.status || 'draft');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleTitleChange = (title) => {
    setForm((f) => ({
      ...f,
      title,
      slug: f.slugTouched ? f.slug : slugify(title),
    }));
  };

  const handleSubmit = async (e, publish) => {
    e.preventDefault();
    if (!form.title.trim()) { toast.error('Give the post a title first'); return; }
    const slug = slugify(form.slug || form.title);
    setSaving(true);
    try {
      if (await BlogService.slugTaken(slug, editingId)) {
        toast.error(`Slug "${slug}" is already used by another post — edit the URL slug`);
        setSaving(false);
        return;
      }
      const payload = {
        title: form.title.trim(),
        slug,
        excerpt: form.excerpt.trim(),
        content: form.content,
        tags: parseTags(form.tags),
        coverImage: form.coverImage.trim(),
        metaTitle: form.metaTitle.trim() || form.title.trim(),
        metaDescription: form.metaDescription.trim() || form.excerpt.trim(),
        status: publish ? 'published' : (form.status === 'published' ? 'published' : 'draft'),
      };
      if (editingId) {
        await BlogService.update(editingId, payload, editingPrevStatus);
        toast.success(publish ? 'Post published' : 'Post updated');
      } else {
        await BlogService.create(payload, currentUser.uid, profile?.name);
        toast.success(publish ? 'Post published' : 'Draft saved');
      }
      resetForm();
      load();
    } catch (err) {
      toast.error(err.message || 'Could not save post');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (post) => {
    const next = post.status === 'published' ? 'draft' : 'published';
    await BlogService.setStatus(post.id, next);
    toast.success(next === 'published' ? 'Post published' : 'Unpublished — no longer visible on /blogs');
    load();
  };

  const handleRemove = async (id) => {
    if (!window.confirm('Delete this post? This cannot be undone.')) return;
    await BlogService.remove(id);
    if (editingId === id) resetForm();
    setItems((prev) => prev.filter((p) => p.id !== id));
  };

  if (!allowed) {
    return (
      <div className="card">
        <h3><BookIcon size={17} /> Blog</h3>
        <p className="muted">You don't have permission to manage the blog. Ask the owner to grant this from Staff Permissions.</p>
      </div>
    );
  }

  if (loading) return <Loader label="Loading blog posts..." />;

  return (
    <div>
      <div className="card">
        <h3><PlusIcon size={17} /> {editingId ? 'Edit post' : 'Write a new post'}</h3>
        <form onSubmit={(e) => handleSubmit(e, false)}>
          <div className="form-group">
            <label>Title</label>
            <input
              value={form.title}
              onChange={(e) => handleTitleChange(e.target.value)}
              placeholder="e.g. 5 Tips to Help Your Child Ace Exam Season"
              required
            />
          </div>

          <div className="form-group">
            <label>URL slug</label>
            <input
              value={form.slug}
              onChange={(e) => setForm({ ...form, slug: slugify(e.target.value), slugTouched: true })}
              placeholder="auto-generated-from-title"
            />
            <p className="faint" style={{ marginTop: 6, marginBottom: 0 }}>
              Post will be published at /blogs/{form.slug || 'your-post-slug'}
            </p>
          </div>

          <div className="form-group">
            <label>Short description (used on the blog list & as fallback meta description)</label>
            <textarea
              rows={2}
              value={form.excerpt}
              onChange={(e) => setForm({ ...form, excerpt: e.target.value })}
              placeholder="One or two sentences summarizing the post"
            />
          </div>

          <div className="form-group">
            <label>Cover image URL (optional)</label>
            <input
              value={form.coverImage}
              onChange={(e) => setForm({ ...form, coverImage: e.target.value })}
              placeholder="https://..."
            />
          </div>

          <div className="form-group">
            <label>Content</label>
            <textarea
              rows={10}
              value={form.content}
              onChange={(e) => setForm({ ...form, content: e.target.value })}
              placeholder="Write the full post here. Leave a blank line between paragraphs."
              required
            />
          </div>

          <div className="form-group">
            <label>Tags (comma separated)</label>
            <input
              value={form.tags}
              onChange={(e) => setForm({ ...form, tags: e.target.value })}
              placeholder="e.g. Exams, Parenting Tips, School Life"
            />
          </div>

          <div className="grid grid-2">
            <div className="form-group">
              <label>SEO title (optional — defaults to the post title)</label>
              <input
                value={form.metaTitle}
                onChange={(e) => setForm({ ...form, metaTitle: e.target.value })}
                placeholder="Shown as the browser tab / search result title"
              />
            </div>
            <div className="form-group">
              <label>Meta description (optional — defaults to the short description)</label>
              <input
                value={form.metaDescription}
                onChange={(e) => setForm({ ...form, metaDescription: e.target.value })}
                placeholder="Shown under the title in search results"
              />
            </div>
          </div>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 4 }}>
            <button className="btn secondary" type="submit" disabled={saving}>
              {editingId ? 'Save changes' : 'Save as draft'}
            </button>
            <button
              className="btn"
              type="button"
              disabled={saving}
              onClick={(e) => handleSubmit(e, true)}
            >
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
        <h3><BookIcon size={17} /> All posts</h3>
        {items.length === 0 ? (
          <p className="muted">No blog posts yet — write your first one above.</p>
        ) : (
          items.map((post) => (
            <div className="list-item" key={post.id}>
              <div>
                <strong>{post.title}</strong>{' '}
                <span className={`badge ${post.status === 'published' ? 'success' : 'neutral'}`}>
                  {post.status === 'published' ? <CheckCircleIcon size={12} /> : null}
                  {post.status === 'published' ? 'Published' : 'Draft'}
                </span>
                <div className="muted">/blogs/{post.slug}</div>
                {post.tags?.length > 0 && (
                  <div className="muted" style={{ fontSize: 12 }}>{post.tags.join(' · ')}</div>
                )}
                <div className="faint" style={{ fontSize: 11.5 }}>
                  {post.status === 'published' && post.publishedAt
                    ? `Published ${new Date(post.publishedAt).toLocaleDateString()}`
                    : `Last updated ${new Date(post.updatedAt || post.createdAt).toLocaleDateString()}`}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button className="btn ghost" onClick={() => startEdit(post)}><EditIcon size={14} /> Edit</button>
                <button className="btn ghost" onClick={() => handleToggleStatus(post)}>
                  {post.status === 'published' ? 'Unpublish' : 'Publish'}
                </button>
                <button className="btn danger" onClick={() => handleRemove(post.id)}><TrashIcon size={14} /></button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
