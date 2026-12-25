import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Edit2, ChevronUp, ChevronDown, Copy, UserPlus } from 'lucide-react';
import { useTheme } from '../ThemeContext';
import { getUiConfig } from '../utils/uiConfig';
import ShareModal from './ShareModal';
import { canShareSection } from '../lib/sharing';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../firebase';

import { matchesReminder, statusAfter } from '../lib/search';
import { activeReminders, completedReminders } from '../lib/reminders';
import { offerUndo } from '../lib/undo';
import CompletedReminders from './CompletedReminders';
import ListSearch from './ListSearch';
import ListStatus from './ListStatus';
import DueDateField from './DueDateField';
import { NO_DUE, dueFields, dueStatus, dueText, parseDue } from '../lib/dueDate';
import { useNow } from '../lib/useNow';

export default function Reminders({ user, dbApi, isActive = true }) {
  const { styleMode } = useTheme();
  const ui = getUiConfig(styleMode);
  const isModern = styleMode === 'modern';
  const [text, setText] = useState('');
  const [label, setLabel] = useState('');
  const [reminders, setReminders] = useState([]);
  const [loadStatus, setLoadStatus] = useState('loading');
  const [search, setSearch] = useState('');
  const textInputRef = useRef(null);
  const [due, setDue] = useState(NO_DUE);
  const [isDueOpen, setIsDueOpen] = useState(false);
  const [isDueInvalid, setIsDueInvalid] = useState(false);
  const [editError, setEditError] = useState('');
  const now = useNow();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [reminderError, setReminderError] = useState('');

  // Custom Modal State
  const [actionError, setActionError] = useState('');
  const [editingReminder, setEditingReminder] = useState(null);

  // Share state
  const [sectionLabels, setSectionLabels] = useState({});
  const [shareModalTarget, setShareModalTarget] = useState(null);
  const [creatingLabelFor, setCreatingLabelFor] = useState(null);

  useEffect(() => {
    if (!user || !dbApi) return;
    setLoadStatus('loading');
    const unsub = dbApi.subscribeReminders((snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      
      data.sort((a, b) => {
        const timeA = a.createdAt?.toMillis?.() ?? (a.createdAt?.seconds ? a.createdAt.seconds * 1000 : 0);
        const timeB = b.createdAt?.toMillis?.() ?? (b.createdAt?.seconds ? b.createdAt.seconds * 1000 : 0);
        return timeA - timeB; 
      });
      setReminders(data);
      setLoadStatus((previous) => statusAfter(snapshot, previous));
    }, () => setLoadStatus('error'));
    return unsub;
  }, [user, dbApi]);

  // Subscribe to labels for reminders section (for share badge)
  useEffect(() => {
    if (!user || !dbApi) return;
    const unsub = dbApi.subscribeLabelsForSection('reminders', (snapshot) => {
      const map = {};
      snapshot.docs.forEach(d => {
        const data = { id: d.id, ...d.data() };
        map[(data.name || '').toLowerCase()] = data;
      });
      setSectionLabels(map);
    });
    return () => unsub();
  }, [user, dbApi]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setReminderError('');
    if (!text.trim() || !user) return;

    const parsedDue = parseDue(due);
    setIsDueInvalid(!parsedDue.ok);
    if (!parsedDue.ok) {
      setIsDueOpen(true);
      return;
    }

    setIsSubmitting(true);
    const cleanLabel = label.trim().toLowerCase();

    try {
      if (dbApi) {
        await dbApi.addReminder({
          text: text.trim(),
          label: cleanLabel,
          ...(parsedDue.dueAt ? { dueAt: parsedDue.dueAt } : {}),
        });
      }

      setText('');
      setLabel('');
      setDue(NO_DUE);
      setIsDueOpen(false);
      setSearch(''); // the new reminder may not match
    } catch (err) {
      setReminderError('could not save, try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Hiding the fields drops their values, so no unseen date is saved
  const toggleDue = () => {
    setDue(NO_DUE);
    setIsDueInvalid(false);
    setIsDueOpen(!isDueOpen);
  };

  const attempt = async (action) => {
    setActionError('');
    try {
      await action();
    } catch (err) {
      console.error('Failed to change reminder:', err);
      setActionError('could not save, try again.');
    }
  };

  const deleteForGood = async (ids) => {
    const items = reminders.filter((reminder) => ids.includes(reminder.id));
    await dbApi.deleteAllReminders(ids);
    offerUndo({
      ...(items.length === 1 ? { name: items[0].text } : { count: items.length }),
      restore: () => dbApi.restoreReminders(items),
    });
  };

  const requestEdit = (r) => {
    setEditError('');
    setEditingReminder({ id: r.id, text: r.text, label: r.label || '', due: dueFields(r.dueAt), hadDue: Boolean(r.dueAt), dueInvalid: false });
  };

  const handleEditSave = async (e) => {
    e.preventDefault();
    if (!editingReminder.text.trim() || !dbApi) return;
    setEditError('');
    const parsedDue = parseDue(editingReminder.due);
    if (!parsedDue.ok) {
      setEditingReminder({ ...editingReminder, dueInvalid: true });
      return;
    }
    try {
      await dbApi.updateReminder(editingReminder.id, {
        text: editingReminder.text.trim(),
        label: editingReminder.label.trim().toLowerCase(),
        ...(parsedDue.dueAt || editingReminder.hadDue ? { dueAt: parsedDue.dueAt } : {}),
      });
      setEditingReminder(null);
    } catch (err) {
      console.error('Failed to save reminder:', err);
      setEditError('could not save, try again.');
    }
  };

  const handleMoveUp = async (e, index) => {
    e.stopPropagation();
    if (index <= 0 || !dbApi) return;
    const current = reminders[index];
    const prev = reminders[index - 1];
    
    if (current.createdAt && prev.createdAt) {
      await dbApi.updateReminder(current.id, { createdAt: prev.createdAt });
      await dbApi.updateReminder(prev.id, { createdAt: current.createdAt });
    }
  };

  const handleMoveDown = async (e, index) => {
    e.stopPropagation();
    if (index >= reminders.length - 1 || !dbApi) return;
    const current = reminders[index];
    const next = reminders[index + 1];
    
    if (current.createdAt && next.createdAt) {
      await dbApi.updateReminder(current.id, { createdAt: next.createdAt });
      await dbApi.updateReminder(next.id, { createdAt: current.createdAt });
    }
  };

  const isSearching = search.trim() !== '';
  const foundReminders = isSearching ? reminders.filter((reminder) => matchesReminder(search, reminder)) : reminders;
  const shownReminders = activeReminders(foundReminders);

  const groupedReminders = shownReminders.reduce((groups, reminder) => {
    const labelKey = reminder.label ? reminder.label.trim().toLowerCase() : '';
    const sectionKey = labelKey || 'ungrouped';

    if (!groups[sectionKey]) {
      groups[sectionKey] = {
        key: sectionKey,
        label: labelKey,
        title: sectionKey === 'ungrouped' ? 'ungrouped' : labelKey,
        items: [],
      };
    }

    groups[sectionKey].items.push(reminder);
    return groups;
  }, {});

  const reminderSections = Object.values(groupedReminders)
    .map((section) => ({
      ...section,
      items: [...section.items].sort((a, b) => {
        const timeA = a.createdAt?.toMillis?.() ?? (a.createdAt?.seconds ? a.createdAt.seconds * 1000 : 0);
        const timeB = b.createdAt?.toMillis?.() ?? (b.createdAt?.seconds ? b.createdAt.seconds * 1000 : 0);
        return timeA - timeB;
      }),
    }))
    .sort((a, b) => {
      if (a.key === 'ungrouped') return 1;
      if (b.key === 'ungrouped') return -1;
      return a.label.localeCompare(b.label);
    });

  const flattenedReminders = reminderSections.flatMap((section) =>
    section.items.map((reminder) => ({ reminder, sectionKey: section.key }))
  );

  const findReminderPosition = (reminderId) => flattenedReminders.findIndex((entry) => entry.reminder.id === reminderId);

  const moveReminderWithinSection = async (e, currentIndex, direction) => {
    e.stopPropagation();
    const targetIndex = currentIndex + direction;
    if (targetIndex < 0 || targetIndex >= flattenedReminders.length) return;

    const currentEntry = flattenedReminders[currentIndex];
    const targetEntry = flattenedReminders[targetIndex];
    if (currentEntry.sectionKey !== targetEntry.sectionKey) return;

    const current = currentEntry.reminder;
    const target = targetEntry.reminder;
    if (current.createdAt && target.createdAt && dbApi) {
      await dbApi.updateReminder(current.id, { createdAt: target.createdAt });
      await dbApi.updateReminder(target.id, { createdAt: current.createdAt });
    }
  };

  return (
    <div className="tab-pane">
      <form className="input-group" onSubmit={handleSubmit}>
        <div className="typing-caret-field" data-empty={!text}>
          <input
            ref={textInputRef}
            type="text"
            placeholder="Add new reminder here"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </div>
        <div className="typing-caret-field" data-empty={!label}>
          <input
            type="text"
            placeholder="Label"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
          />
        </div>
        <button type="button" className="due-toggle" aria-expanded={isDueOpen} onClick={toggleDue}>
          {isDueOpen ? ui.due.close : ui.due.add}
        </button>
        {isDueOpen && (
          <DueDateField value={due} onChange={(value) => { setDue(value); setIsDueInvalid(false); }} invalid={isDueInvalid} styleMode={styleMode} />
        )}
        <button type="submit" disabled={isSubmitting || !text.trim()}>Add</button>
      </form>
      {reminderError && <p role="alert">{reminderError}</p>}

      <h2 className="tab-title">{ui.tabs.reminders}</h2>

      {reminders.length > 0 && <ListSearch value={search} onChange={setSearch} isActive={isActive} styleMode={styleMode} name="reminders" />}
      {actionError && <p role="alert">{actionError}</p>}
      {reminders.length === 0 && <ListStatus kind={loadStatus === 'ready' ? 'empty' : loadStatus} onAction={() => textInputRef.current?.focus()} styleMode={styleMode} />}
      {reminders.length > 0 && shownReminders.length === 0 && <ListStatus kind={isSearching ? 'noMatches' : 'allDone'} styleMode={styleMode} />}

      {reminderSections.map((section) => (
        <section key={section.key} className="section-block">
          <h3 className="section-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span>{section.title}</span>

            {/* Shared badge */}
            {section.label && sectionLabels[section.label]?.isShared && (
              <span className="share-badge" style={{
                fontSize: isModern ? '0.7rem' : '0.75rem',
                padding: isModern ? '2px 8px' : '0 4px',
                borderRadius: isModern ? '999px' : '0',
                background: isModern ? 'rgba(255,255,255,0.1)' : 'transparent',
                border: isModern ? 'none' : '1px solid var(--border-color)',
                color: 'var(--text-muted)',
                whiteSpace: 'nowrap',
                display: 'inline-flex', alignItems: 'center', gap: '4px',
              }}>
                {isModern
                  ? ui.share.badgeCount.replace('{n}', Object.keys(sectionLabels[section.label]?.members || {}).length)
                  : ui.share.badge}
              </span>
            )}

            {/* Share button (only for named sections, not ungrouped) */}
            {section.label && canShareSection("reminders") && (
              <button
                className="icon-btn share-trigger"
                title={ui.share.btn}
                disabled={creatingLabelFor === section.label}
                style={{
                  padding: isModern ? '4px' : '0 4px',
                  fontSize: '0.75rem',
                  color: sectionLabels[section.label]?.isShared ? 'var(--color-accent)' : 'var(--text-muted)',
                  opacity: creatingLabelFor === section.label ? 0.5 : 1,
                  textTransform: 'var(--text-transform)',
                  transition: 'color 0.2s ease',
                }}
                onClick={async (e) => {
                  e.stopPropagation();
                  if (sectionLabels[section.label]) {
                    setShareModalTarget(sectionLabels[section.label]);
                    return;
                  }
                  setCreatingLabelFor(section.label);
                  try {
                    const labelId = await dbApi.createOrGetLabel(section.label, 'reminders', {
                      displayName: user?.displayName,
                      email: user?.email,
                    });
                    const snap = await getDoc(doc(db, 'labels', labelId));
                    if (snap.exists()) {
                      setShareModalTarget({ id: snap.id, ...snap.data() });
                    }
                  } catch (err) {
                    console.error('Failed to provision label:', err);
                  } finally {
                    setCreatingLabelFor(null);
                  }
                }}
              >
                {isModern ? <UserPlus size={14} /> : ui.share.btn}
              </button>
            )}
          </h3>
          <div className="list-container">
            {section.items.map((r) => {
              const globalIndex = findReminderPosition(r.id);
              const prevEntry = globalIndex > 0 ? flattenedReminders[globalIndex - 1] : null;
              const nextEntry = globalIndex < flattenedReminders.length - 1 ? flattenedReminders[globalIndex + 1] : null;
              const canMoveUp = !isSearching && globalIndex > 0 && prevEntry && prevEntry.sectionKey === section.key;
              const canMoveDown = !isSearching && globalIndex < flattenedReminders.length - 1 && nextEntry && nextEntry.sectionKey === section.key;

              return (
                <div key={r.id} className="list-item reminder-item">
                  <div className="item-content" style={{gap: '16px'}}>
                    <label className="checkbox-container">
                      <input
                        type="checkbox"
                        checked={false}
                        aria-label={`Complete: ${r.text}`}
                        onChange={() => attempt(() => dbApi.completeReminder(r.id))}
                      />
                      <span className="checkmark"></span>
                    </label>
                    <div className="item-text-stack">
                      <span className="item-text" style={{whiteSpace: 'normal', wordBreak: 'break-word'}}>
                        {r.text}
                      </span>
                      {dueStatus(r.dueAt, now) && (
                        <span className={`due-text due-${dueStatus(r.dueAt, now)}`}>{dueText(r.dueAt, ui.due.status, now)}</span>
                      )}
                    </div>
                  </div>
                  <div className="item-actions">
                    <div className="order-controls" style={{ display: 'flex', flexDirection: 'column', padding: '0 4px', gap: '2px' }}>
                      <button
                        className="icon-btn"
                        onClick={(e) => moveReminderWithinSection(e, globalIndex, -1)}
                        disabled={!canMoveUp}
                        style={{ padding: '0px', border: 'none', height: '14px', lineHeight: 1 }}
                      >
                        <ChevronUp size={14} opacity={canMoveUp ? 0.8 : 0.3} />
                      </button>
                      <button
                        className="icon-btn"
                        onClick={(e) => moveReminderWithinSection(e, globalIndex, 1)}
                        disabled={!canMoveDown}
                        style={{ padding: '0px', border: 'none', height: '14px', lineHeight: 1 }}
                      >
                        <ChevronDown size={14} opacity={canMoveDown ? 0.8 : 0.3} />
                      </button>
                    </div>
                    <button className="icon-btn" onClick={(e) => { e.stopPropagation(); navigator.clipboard.writeText(r.text); }} title="Copy">
                      <Copy size={14} />
                    </button>
                    <button className="icon-btn" onClick={() => requestEdit(r)}>
                      <Edit2 size={14} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ))}

      {reminders.length > 0 && (
        <CompletedReminders
          reminders={completedReminders(foundReminders)}
          onRestore={(id) => attempt(() => dbApi.restoreReminder(id))}
          onDelete={(ids) => attempt(() => deleteForGood(ids))}
          now={now}
          styleMode={styleMode}
        />
      )}

      {editingReminder && createPortal(
        <div className="custom-modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setEditingReminder(null); }}>
          <div className="custom-modal">
            <p style={{marginBottom: "16px"}}>Edit Reminder</p>
            <form onSubmit={handleEditSave} className="input-group">
               <div className="typing-caret-field" data-empty={!editingReminder.text}>
                 <input 
                   type="text" 
                   value={editingReminder.text} 
                   onChange={e => setEditingReminder({...editingReminder, text: e.target.value})}
                 />
               </div>
               <div className="typing-caret-field" data-empty={!editingReminder.label}>
                 <input 
                   type="text" 
                   value={editingReminder.label} 
                   onChange={e => setEditingReminder({...editingReminder, label: e.target.value})}
                   placeholder="Label"
                 />
               </div>
               <DueDateField
                 value={editingReminder.due}
                 onChange={(value) => setEditingReminder({ ...editingReminder, due: value, dueInvalid: false })}
                 invalid={editingReminder.dueInvalid}
                 styleMode={styleMode}
               />
               {editError && <p role="alert">{editError}</p>}
               <div className="modal-actions" style={{marginTop: "8px"}}>
                 <button type="button" onClick={() => setEditingReminder(null)}>Cancel</button>
                 <button type="submit" className="btn-primary" disabled={!editingReminder.text.trim()}>Save</button>
               </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* Share Modal */}
      {shareModalTarget && user && (
        <ShareModal
          label={shareModalTarget}
          currentUser={user}
          onClose={() => setShareModalTarget(null)}
          dbApi={dbApi}
        />
      )}
    </div>
  );
}
