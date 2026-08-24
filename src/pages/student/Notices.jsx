import React, { useEffect, useState } from 'react';
import { AnnouncementService } from '../../services/announcementService';
import { StudentService } from '../../services/studentService';
import { useAuth } from '../../context/AuthContext';
import Loader from '../../components/Loader';
import { AnnouncementsIcon, AlertIcon } from '../../components/icons/Icons';

const PAGE_SIZE = 20;

/**
 * Paginated ("Load more") instead of fetching the entire announcements
 * history in one read — with a few thousand students, "every student who
 * opens Notices reads the whole collection" turns even a modest history
 * into a huge read multiplier (e.g. 2,000 students x 50 announcements =
 * 100,000 reads from this one page alone). Most students only ever look at
 * the most recent handful anyway, so a bounded first page keeps that cost
 * fixed no matter how large the collection grows over the school year.
 */
export default function Notices() {
  const { currentUser } = useAuth();
  const [items, setItems] = useState([]);
  const [student, setStudent] = useState(null);
  const [lastDoc, setLastDoc] = useState(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState(null);

  const isVisible = (a, s) => (
    a.audience === 'all' || a.audience === 'students' || (s && a.audience === s.classId)
  );

  useEffect(() => {
    setLoading(true);
    setLoadError(null);
    Promise.all([AnnouncementService.page(PAGE_SIZE), StudentService.get(currentUser.uid)])
      .then(([{ rows, lastDoc: cursor, hasMore: more }, s]) => {
        setStudent(s);
        setItems(rows.filter((a) => isVisible(a, s)));
        setLastDoc(cursor);
        setHasMore(more);
      })
      .catch((err) => setLoadError(err.message || 'Could not load notices.'))
      .finally(() => setLoading(false));
  }, [currentUser.uid]);

  const loadMore = async () => {
    setLoadingMore(true);
    try {
      const { rows, lastDoc: cursor, hasMore: more } = await AnnouncementService.page(PAGE_SIZE, lastDoc);
      setItems((prev) => [...prev, ...rows.filter((a) => isVisible(a, student))]);
      setLastDoc(cursor);
      setHasMore(more);
    } catch (err) {
      setLoadError(err.message || 'Could not load more notices.');
    } finally {
      setLoadingMore(false);
    }
  };

  if (loading) return <Loader label="Loading notices..." />;

  return (
    <div className="card">
      <h3><AnnouncementsIcon size={17} /> Notices</h3>
      {loadError && <p className="muted"><AlertIcon size={14} style={{ verticalAlign: -2 }} /> {loadError}</p>}
      {!loadError && items.length === 0 && <p className="muted">No notices yet.</p>}
      {items.map((n) => (
        <div className="list-item" key={n.id}>
          <div>
            <strong>{n.title}</strong>
            <div className="muted">{n.message}</div>
            <div className="muted">{new Date(n.createdAt).toLocaleString()}</div>
          </div>
        </div>
      ))}
      {hasMore && (
        <button type="button" className="btn secondary" onClick={loadMore} disabled={loadingMore} style={{ marginTop: 8 }}>
          {loadingMore ? 'Loading...' : 'Load more'}
        </button>
      )}
    </div>
  );
}
