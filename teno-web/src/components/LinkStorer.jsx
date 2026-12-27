import React, { useState, useEffect, useLayoutEffect, useRef, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { ExternalLink, MoreVertical, Trash2, Globe, Star, Edit2, ChevronUp, ChevronDown, Copy, GripVertical, Plus, UserPlus, Check } from 'lucide-react';
import { useTheme } from '../ThemeContext';
import { getUiConfig } from '../utils/uiConfig';
import ShareModal from './ShareModal';
import { useFeatureFlags } from '../FeatureFlagContext';
import { canShareSection } from '../lib/sharing';
import { isSafeHttpUrl } from '../lib/url';
import { getSortKey, toMs } from '../lib/linkOrder';
import { canRestore, deleteWithUndo } from '../lib/undo';
import { MAX_PRICE, boughtItems, cleanPrice, itemsToBuy } from '../lib/cart';
import CompletedReminders from './CompletedReminders';
import { useSectionLabels } from '../lib/useSectionLabels';
import { findDuplicate } from '../lib/urlKey';
import { matchesLink, statusAfter } from '../lib/search';
import ListSearch from './ListSearch';
import { TITLE_MAX, clipTitle } from '../lib/titles';
import ListStatus from './ListStatus';
import { doc, getDoc, serverTimestamp } from 'firebase/firestore';

// A phone shows the URL keyboard and leaves the address as typed. The type stays "text", so example.com without https:// is allowed.
const URL_KEYBOARD = { inputMode: 'url', autoCapitalize: 'none', autoCorrect: 'off', spellCheck: false };

export default function LinkStorer({ collectionName = 'saved_links', title = 'Saved Links', isActive = true, user, dbApi, openFormSignal, terminalVisible = false, terminalHeight = 0, onLinkOpen }) {
  const { styleMode } = useTheme();
  const { isEnabled } = useFeatureFlags();
  const ui = getUiConfig(styleMode);
  const words = ui.bought;
  const [url, setUrl] = useState('');
  const [altUrl, setAltUrl] = useState('');
  const [price, setPrice] = useState('');
  const [nickname, setNickname] = useState('');
  const [description, setDescription] = useState('');
  const [label, setLabel] = useState('');
  const [links, setLinks] = useState([]);
  const [loadStatus, setLoadStatus] = useState('loading');
  const [search, setSearch] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [editError, setEditError] = useState('');
  const [activeMenu, setActiveMenu] = useState(null);
  const isCart = collectionName === 'cart_items';
  const [activeMenuDirection, setActiveMenuDirection] = useState('down');
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [scrollTrigger, setScrollTrigger] = useState(0);

  // Custom Modal State
  const [pendingDelete, setPendingDelete] = useState(null);
  const [editingLabelKey, setEditingLabelKey] = useState(null); // sectionKey being renamed
  const [editingLabelValue, setEditingLabelValue] = useState('');
  const [pendingDeleteLabel, setPendingDeleteLabel] = useState(null); // sectionKey of label to delete
  const [editingItem, setEditingItem] = useState(null);
  const [copiedId, setCopiedId] = useState(null);
  const [copiedFading, setCopiedFading] = useState(false);
  const copiedTimerRef = useRef(null);
  const copiedFadeRef = useRef(null);
  
  const [labelOrder, setLabelOrder] = useState([]);
  const [actionError, setActionError] = useState('');
  const sharing = useSectionLabels({
    type: isCart ? 'cart' : 'links',
    collectionName,
    items: links,
    user,
    dbApi,
    update: (id, data) => dbApi.updateEntry(collectionName, id, data),
  });
  const lastOpenSignal = useRef(openFormSignal);
  const nicknameInputRef = useRef(null);
  const formRef = useRef(null);
  const toggleBtnRef = useRef(null);

  // Drag & drop state (modern mode only)
  const [dragOverId, setDragOverId] = useState(null);   // id of item being hovered — drives visual indicator
  const [dragOverPos, setDragOverPos] = useState(null);  // 'before' | 'after' — for CSS class only
  const dragOverPosRef = useRef(null);  // always-current pos — read this in onDrop, not the state closure
  const dragSourceRef = useRef(null);   // { id, sectionKey } — globalIndex recalculated at drop time
  
  // FLIP animation state
  const paneRef = useRef(null);
  const prevRectsRef = useRef({});
  // Tracks the serialized item order from the previous render.
  // Used to skip FLIP when Firestore fires a second snapshot with identical order
  // (e.g. after serverTimestamp resolution, or after an optimistic label reorder).
  const prevFlattenedKeyRef = useRef('');

  const handleMoveSection = async (e, sectionLabel, direction) => {
    e.preventDefault();
    e.stopPropagation();
    
    const labelsOf = (sections) => sections
      .filter(s => s.key !== 'favorites' && s.key !== 'ungrouped')
      .map(s => s.label);
    const currentLabels = labelsOf(displaySections);

    const oldIndex = currentLabels.indexOf(sectionLabel);
    if (oldIndex === -1) return;

    const newIndex = oldIndex + direction;
    if (newIndex < 0 || newIndex >= currentLabels.length) return;

    setActionError('');
    // Labels that only hold bought items are not shown, but keep their place
    const swapped = { [sectionLabel]: currentLabels[newIndex], [currentLabels[newIndex]]: sectionLabel };
    const newLabels = labelsOf(allSections).map((name) => swapped[name] || name);

    try {
      // Optimistically update local state so UI updates instantly
      setLabelOrder(newLabels);
      if (dbApi) {
        await dbApi.updateLabelOrder(collectionName, newLabels);
      }
    } catch (err) {
      console.error("Error updating label order:", err);
      setActionError('could not reorder, try again.');
    }
  };

  useEffect(() => {
    if (!user || !dbApi) return;
    setLoadStatus('loading');

    const unsubSettings = dbApi.subscribeLabelOrder(collectionName, (docSnap) => {
      if (docSnap.exists()) {
        setLabelOrder(docSnap.data().order || []);
      } else {
        setLabelOrder([]);
      }
    });

    const unsub = dbApi.subscribeEntries(collectionName, (snapshot) => {
      const data = snapshot.docs.map(d => ({ id: d.id, ...d.data({ serverTimestamps: 'estimate' }) }));
      
      // Sort: favorites first (by favoritedAt asc — starred in order), then regular (by sortKey, falling back to createdAt)
      data.sort((a, b) => {
        if (a.isFavorite && !b.isFavorite) return -1;
        if (!a.isFavorite && b.isFavorite) return 1;
        if (a.isFavorite && b.isFavorite) {
          // Both favorites: sort by when they were starred (oldest star first = stable order)
          const favA = a.favoritedAt?.toMillis?.() ?? (a.favoritedAt?.seconds ? a.favoritedAt.seconds * 1000 : 0);
          const favB = b.favoritedAt?.toMillis?.() ?? (b.favoritedAt?.seconds ? b.favoritedAt.seconds * 1000 : 0);
          return favA - favB;
        }
        // Both regular: sort by sortKey asc (lower = top), falling back to createdAt
        return getSortKey(a) - getSortKey(b);
      });
      
      setLinks(data);
      setLoadStatus((previous) => statusAfter(snapshot, previous));
    }, () => setLoadStatus('error'));
    
    let storageListener = null;

    // Check initial pending website from background script
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      chrome.storage.local.get(['pendingWebsiteAdd'], (result) => {
        if (result.pendingWebsiteAdd) {
          const { url, title } = result.pendingWebsiteAdd;
          setUrl(url || '');
          setNickname(clipTitle(title));
          setIsFormOpen(true);
          chrome.storage.local.remove('pendingWebsiteAdd');
        }
      });

      // Listen for commands triggering when panel is already open
      storageListener = (changes, areaName) => {
        if (areaName === 'local' && changes.pendingWebsiteAdd && changes.pendingWebsiteAdd.newValue) {
          const { url, title } = changes.pendingWebsiteAdd.newValue;
          setUrl(url || '');
          setNickname(clipTitle(title));
          setIsFormOpen(true);
          chrome.storage.local.remove('pendingWebsiteAdd');
        }
      };
      
      chrome.storage.onChanged.addListener(storageListener);
    }

    return () => {
      unsub();
      unsubSettings();
      if (storageListener && typeof chrome !== 'undefined' && chrome.storage && chrome.storage.onChanged) {
        chrome.storage.onChanged.removeListener(storageListener);
      }
    };
  }, [collectionName, user, dbApi]);

  useEffect(() => {
    if (openFormSignal === undefined) return;
    if (lastOpenSignal.current !== openFormSignal) {
      setIsFormOpen(true);
      lastOpenSignal.current = openFormSignal;
    }
  }, [openFormSignal]);

  useEffect(() => {
    if (!isFormOpen) return;
    const focusTimer = setTimeout(() => {
      nicknameInputRef.current?.focus();
      if (formRef.current) {
        const pane = formRef.current.closest('.slide-pane');
        if (pane) {
          pane.scrollTo({ top: 0, behavior: 'smooth' });
        } else {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      }
    }, 150);
    return () => clearTimeout(focusTimer);
  }, [isFormOpen, scrollTrigger]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      setActiveMenu(null);
      setActiveMenuDirection('down');
      // Close the add-link form if the click is outside it and outside the toggle button
      if (
        isFormOpen &&
        formRef.current && !formRef.current.contains(e.target) &&
        toggleBtnRef.current && !toggleBtnRef.current.contains(e.target)
      ) {
        setIsFormOpen(false);
      }
    };
    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, [isFormOpen]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    if (!url.trim() || !nickname.trim() || !user) return;
    if (sharing.isReadOnly(label)) {
      setFormError(ui.share.viewOnly);
      return;
    }

    let cleanUrl = url.trim();
    if (!cleanUrl.startsWith('http://') && !cleanUrl.startsWith('https://')) {
      cleanUrl = 'https://' + cleanUrl;
    }

    let domain = '';
    try {
      const urlObj = new URL(cleanUrl);
      domain = urlObj.hostname;
    } catch (err) {
      domain = cleanUrl;
    }

    let altDomain = '';
    const cleanAltUrl = altUrl.trim();
    if (cleanAltUrl) {
      let normalAlt = cleanAltUrl;
      if (!normalAlt.startsWith('http://') && !normalAlt.startsWith('https://')) normalAlt = 'https://' + normalAlt;
      try { altDomain = new URL(normalAlt).hostname; } catch { altDomain = normalAlt; }
    }

    setIsSubmitting(true);
    const cleanLabel = label.trim().toLowerCase();

    try {
      if (dbApi) {
        await dbApi.addEntry(collectionName, {
          url: cleanUrl,
          ...(cleanAltUrl ? { altUrl: /^https?:\/\//.test(cleanAltUrl) ? cleanAltUrl : 'https://' + cleanAltUrl, altDomain } : {}),
          nickname: nickname.trim(),
          description: description.trim(),
          ...(isCart && cleanPrice(price) ? { price: cleanPrice(price) } : {}),
          label: cleanLabel,
          ...sharing.fieldsFor(cleanLabel),
          domain: domain,
          isFavorite: false,
        });
      }

      setUrl('');
      setAltUrl('');
      setPrice('');
      setNickname('');
      setDescription('');
      setLabel('');
      setSearch(''); // the new item may not match
    } catch (err) {
      setFormError('could not save, try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpen = useCallback((e, link, newWindow = false) => {
    if (e && e.preventDefault) {
      e.preventDefault();
      e.stopPropagation();
    }

    if (!isSafeHttpUrl(link.url)) {
      setActiveMenu(null);
      return;
    }

    void onLinkOpen?.({ collectionName, link });

    if (typeof chrome !== 'undefined' && chrome.tabs) {
      if (newWindow) {
        chrome.windows.create({ url: link.url });
      } else {
        chrome.tabs.create({ url: link.url, active: false });
      }
    } else {
      // Fallback for non-extension environment (Vite Dev Server)
      window.open(link.url, '_blank', 'noopener,noreferrer');
    }
    setActiveMenu(null);
  }, [collectionName, onLinkOpen]);

  /** Runs a change and shows a message when it cannot be saved. Resolves to true when it was. */
  const attempt = async (action, message = 'could not save, try again.') => {
    setActionError('');
    try {
      await action();
      return true;
    } catch (err) {
      console.error('Failed to change the list:', err);
      setActionError(message);
      return false;
    }
  };

  const toggleFavorite = async (id, currentFav) => {
    if (!dbApi) return;
    const isNowFavorite = !currentFav;

    if (isNowFavorite) {
      // Starring: stamp favoritedAt = now → item goes to END of favorites
      // (favorites sorted by favoritedAt asc, so newest star = last)
      await attempt(() => dbApi.updateEntry(collectionName, id, {
        isFavorite: true,
        favoritedAt: serverTimestamp(),
      }));
    } else {
      // Unstarring: set sortKey to 0 so item floats to TOP of its label group
      // (regular links sorted by sortKey asc, lowest = first). createdAt is never touched.
      await attempt(() => dbApi.updateEntry(collectionName, id, {
        isFavorite: false,
        favoritedAt: null,
        sortKey: 0,
      }));
    }
  };

  const markBought = (id, boughtAt) => attempt(() => dbApi.updateEntry(collectionName, id, { boughtAt }));

  const deleteBought = async (ids) => {
    const items = links.filter((link) => ids.includes(link.id));
    await deleteWithUndo({
      ...(items.length === 1 ? { name: items[0].nickname } : { count: items.length }),
      remove: () => Promise.all(items.map((item) => dbApi.deleteEntry(collectionName, item.id))),
      restore: items.every((item) => canRestore(item, user.uid)) ? () => dbApi.restoreEntries(collectionName, items) : undefined,
    });
  };

  const requestDelete = (id) => {
    setPendingDelete(id);
    setActiveMenu(null);
  }

  const requestDeleteLabel = (sectionKey) => {
    setPendingDeleteLabel(sectionKey);
  };

  const confirmDeleteLabel = async (deleteItems = false) => {
    if (!pendingDeleteLabel || !dbApi) return;
    const section = allSections.find(s => s.key === pendingDeleteLabel);
    setPendingDeleteLabel(null);
    if (!section) return;

    const { title: name, items } = section;
    let ids = [];
    await deleteWithUndo(deleteItems ? {
      name,
      count: items.length,
      remove: () => Promise.all(items.map(item => dbApi.deleteEntry(collectionName, item.id))),
      restore: items.every(item => canRestore(item, user.uid)) ? () => dbApi.restoreEntries(collectionName, items) : undefined,
    } : {
      name,
      count: items.length,
      remove: async () => {
        ids = await Promise.all(items.map(item => sharing.saveItem(item, { label: '' })));
      },
      // An item that left a label with a document is private now, and can have a new id
      restore: () => Promise.all(items.map((item, i) => sharing.saveItem(
        { ...item, id: ids[i] || item.id, label: '', labelId: undefined },
        { label: item.label || '' }
      ))),
    });
  };

  const startEditLabel = (sectionKey, currentTitle) => {
    setEditingLabelKey(sectionKey);
    setEditingLabelValue(currentTitle);
  };

  const cancelEditLabel = () => {
    setEditingLabelKey(null);
    setEditingLabelValue('');
  };

  const saveEditLabel = async (sectionKey) => {
    const newName = editingLabelValue.trim().toLowerCase();
    if (!newName || newName === sectionKey || !dbApi) {
      cancelEditLabel();
      return;
    }
    const section = allSections.find(s => s.key === sectionKey);
    if (!section) { cancelEditLabel(); return; }
    // The field stays open when the rename fails, so the new name is not lost
    if (sharing.isReadOnly(newName) || (sharing.labelOf(sectionKey) && sharing.labelOf(newName))) {
      setActionError(sharing.isReadOnly(newName) ? ui.share.viewOnly : ui.share.labelExists);
      return;
    }
    const saved = await attempt(() => sharing.renameLabel(sectionKey, newName, section.items));
    if (saved) cancelEditLabel();
  };

  const confirmDelete = async () => {
    const item = links.find(link => link.id === pendingDelete);
    setPendingDelete(null);
    if (!item || !dbApi) return;
    await deleteWithUndo({
      name: item.nickname,
      remove: () => dbApi.deleteEntry(collectionName, item.id),
      restore: canRestore(item, user.uid) ? () => dbApi.restoreEntries(collectionName, [item]) : undefined,
    });
  };

  const requestEdit = (link) => {
    setEditingItem({
      item: link,
      nickname: link.nickname,
      url: link.url,
      altUrl: link.altUrl || '',
      price: cleanPrice(link.price),
      description: link.description || '',
      label: link.label || '',
    });
    setEditError('');
    setActiveMenu(null);
  };

  const handleEditSave = async (e) => {
    e.preventDefault();
    setEditError('');
    if (!editingItem.nickname.trim() || !editingItem.url.trim()) return;

    let cleanUrl = editingItem.url.trim();
    if (!cleanUrl.startsWith('http://') && !cleanUrl.startsWith('https://')) {
      cleanUrl = 'https://' + cleanUrl;
    }

    let domain = '';
    try {
      const urlObj = new URL(cleanUrl);
      domain = urlObj.hostname;
    } catch (err) {
      domain = cleanUrl;
    }

    const cleanLabel = editingItem.label.trim().toLowerCase();
    if (cleanLabel !== normalizeLabel(editingItem.item.label || '') && sharing.isReadOnly(cleanLabel)) {
      setEditError(ui.share.viewOnly);
      return;
    }
    let altDomain = '';
    const cleanAltUrl = (editingItem.altUrl || '').trim();
    if (cleanAltUrl) {
      let normalAlt = cleanAltUrl;
      if (!normalAlt.startsWith('http://') && !normalAlt.startsWith('https://')) normalAlt = 'https://' + normalAlt;
      try { altDomain = new URL(normalAlt).hostname; } catch { altDomain = normalAlt; }
    }
    
    try {
      if (dbApi) {
        await sharing.saveItem(editingItem.item, {
          nickname: editingItem.nickname.trim(),
          url: cleanUrl,
          domain,
          ...(cleanAltUrl ? { altUrl: /^https?:\/\//.test(cleanAltUrl) ? cleanAltUrl : 'https://' + cleanAltUrl, altDomain } : { altUrl: '', altDomain: '' }),
          description: editingItem.description.trim(),
          ...(isCart ? { price: cleanPrice(editingItem.price) } : {}),
          label: cleanLabel,
        });
      }
      setEditingItem(null);
    } catch (err) {
      setEditError('could not save, try again.');
    }
  };

  const handleMoveUp = async (e, index) => {
    e.stopPropagation();
    if (index <= 0 || !dbApi) return;
    const current = links[index];
    const prev = links[index - 1];
    if (current.isFavorite !== prev.isFavorite) return;
    
    await dbApi.updateEntry(collectionName, current.id, { sortKey: getSortKey(prev) });
    await dbApi.updateEntry(collectionName, prev.id, { sortKey: getSortKey(current) });
  };

  const handleMoveDown = async (e, index) => {
    e.stopPropagation();
    if (index >= links.length - 1 || !dbApi) return;
    const current = links[index];
    const next = links[index + 1];
    if (current.isFavorite !== next.isFavorite) return;
    
    await dbApi.updateEntry(collectionName, current.id, { sortKey: getSortKey(next) });
    await dbApi.updateEntry(collectionName, next.id, { sortKey: getSortKey(current) });
  };

  /**
   * Reorder items in a section by stamping every item with a fresh, unique
   * numeric sortKey that encodes the desired position. createdAt is never written.
   *
   * @param {string} secKey  - sectionKey to operate on
   * @param {string[]} newIds - item IDs in the desired new order
   */
  const performSectionReorder = async (secKey, newIds) => {
    if (!dbApi) return;
    const base = Date.now();
    // Space items 1 s apart so there is clear gap for future insertions
    // newIds[0] gets the smallest sortKey, newIds[last] gets the largest
    const updates = newIds.map((id, i) => ({
      id,
      sortKey: base - (newIds.length - 1 - i) * 1000,
    }));
    await attempt(() => Promise.all(
      updates.map(({ id, sortKey }) =>
        dbApi.updateEntry(collectionName, id, { sortKey })
      )
    ), 'could not reorder, try again.');
  };

  const normalizeLabel = (value) => value.trim().toLowerCase();

  // Every section with all its items. Actions on a whole label use this, so a search never hides items from them.
  const groupedLinks = links.reduce((groups, link) => {
    const labelKey = link.label ? normalizeLabel(link.label) : '';
    const sectionKey = labelKey || (link.isFavorite ? 'favorites' : 'ungrouped');

    if (!groups[sectionKey]) {
      groups[sectionKey] = {
        key: sectionKey,
        label: labelKey,
        title: sectionKey === 'favorites' ? 'favourites' : sectionKey,
        items: [],
      };
    }

    groups[sectionKey].items.push(link);
    return groups;
  }, {});

  const allSections = Object.values(groupedLinks)
    .map((section) => ({
      ...section,
      items: [...section.items].sort((a, b) => {
        if (section.key !== 'favorites') {
          if (a.isFavorite && !b.isFavorite) return -1;
          if (!a.isFavorite && b.isFavorite) return 1;
        }
        return getSortKey(a) - getSortKey(b);
      }),
    }))
    .sort((a, b) => {
      if (a.key === 'favorites') return -1;
      if (b.key === 'favorites') return 1;
      if (a.key === 'ungrouped') return 1;
      if (b.key === 'ungrouped') return -1;
      
      const indexA = labelOrder.indexOf(a.label);
      const indexB = labelOrder.indexOf(b.label);
      
      if (indexA !== -1 && indexB !== -1) return indexA - indexB;
      if (indexA !== -1) return -1;
      if (indexB !== -1) return 1;
      
      return a.label.localeCompare(b.label);
    });

  const isSearching = search.trim() !== '';
  const shown = (link) => !(isCart && link.boughtAt) && (!isSearching || matchesLink(search, link));
  // Something bought before can go in the cart again
  const duplicate = useMemo(() => findDuplicate(isCart ? itemsToBuy(links) : links, url), [links, url, isCart]);
  const displaySections = allSections
    .map((section) => ({ ...section, items: section.items.filter(shown) }))
    .filter((section) => section.items.length > 0);
  const bought = isCart ? boughtItems(links).filter((link) => !isSearching || matchesLink(search, link)) : [];

  const flattenedDisplay = displaySections.flatMap((section) =>
    section.items.map((link) => ({
      link,
      sectionKey: section.key,
      favoriteGroup: section.favoriteGroup,
    }))
  );



  const findItemPosition = (itemId) => flattenedDisplay.findIndex((entry) => entry.link.id === itemId);

  useEffect(() => {
    const handleGlobalKeyDown = (e) => {
      if (!isActive || e.ctrlKey || e.metaKey || e.altKey) return;
      // Don't trigger if user is typing in an input or textarea
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      
      const keyIndex = parseInt(e.key) - 1;
      if (!isNaN(keyIndex) && keyIndex >= 0 && keyIndex < 9) {
        const entry = flattenedDisplay[keyIndex];
        if (entry) {
          handleOpen(e, entry.link);
        }
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [flattenedDisplay, handleOpen, isActive]);

  const handleMoveWithinDisplay = async (e, currentIndex, direction) => {
    e.stopPropagation();
    const targetIndex = currentIndex + direction;
    if (targetIndex < 0 || targetIndex >= flattenedDisplay.length) return;

    const currentEntry = flattenedDisplay[currentIndex];
    const targetEntry  = flattenedDisplay[targetIndex];
    if (currentEntry.sectionKey !== targetEntry.sectionKey) return;

    const secKey  = currentEntry.sectionKey;
    const secItems = flattenedDisplay.filter(e => e.sectionKey === secKey).map(e => e.link.id);
    // Swap the two positions in the section's id array
    const localIdx = secItems.indexOf(currentEntry.link.id);
    const localTgt = secItems.indexOf(targetEntry.link.id);
    if (localIdx === -1 || localTgt === -1) return;
    [secItems[localIdx], secItems[localTgt]] = [secItems[localTgt], secItems[localIdx]];
    await performSectionReorder(secKey, secItems);
  };

  const isModern = styleMode === 'modern';

  useLayoutEffect(() => {
    // Only run FLIP in modern mode — classic mode has no drag-reorder animation.
    // A search filters the list on every key press, so cards appear in place instead of sliding.
    if (!isModern || isSearching) {
      prevRectsRef.current = {};
      prevFlattenedKeyRef.current = '';
      return;
    }

    // Compute a stable key representing the current order+set of item IDs.
    const currentKey = flattenedDisplay.map(e => e.link.id).join(',');

    // Guard: if the serialized order hasn't changed since last render, skip the FLIP.
    // This prevents double-firing caused by Firestore sending a second snapshot after
    // serverTimestamp resolution (add-link) or after an optimistic label reorder write.
    if (currentKey === prevFlattenedKeyRef.current) {
      return;
    }
    prevFlattenedKeyRef.current = currentKey;

    const elements = Array.from(paneRef.current.querySelectorAll('.list-item[data-link-id]'));
    const currentRects = {};
    const moved = [];

    // 0. Crucial fix: Clear any mid-flight animations BEFORE reading the new bounding rect.
    // If a previous FLIP animation was still running, getBoundingClientRect would read the
    // visual position (with transform) rather than the new natural DOM position.
    elements.forEach(el => {
      clearTimeout(el._flipTimeout);
      el.style.transition = 'none';
      el.style.transform = 'none';
    });

    // 1. Snapshot new natural positions, measured from the tab: it can have scrolled or slid in since
    const pane = paneRef.current.getBoundingClientRect();
    elements.forEach(el => {
      const id = el.getAttribute('data-link-id');
      const rect = el.getBoundingClientRect();
      currentRects[id] = { top: rect.top - pane.top, left: rect.left - pane.left };
    });

    // 2. Invert (apply transform to move element back to old position instantly).
    // Skip items that have no previous rect (newly added items) — they should just appear
    // in place without animating FROM somewhere, which would cause a jarring flash.
    elements.forEach(el => {
      const id = el.getAttribute('data-link-id');
      const prevRect = prevRectsRef.current[id];
      const currentRect = currentRects[id];

      if (prevRect && !el.classList.contains('dragging')) {
        const deltaY = prevRect.top - currentRect.top;
        const deltaX = prevRect.left - currentRect.left;

        if (deltaX !== 0 || deltaY !== 0) {
          el.style.transform = `translate(${deltaX}px, ${deltaY}px)`;
          moved.push(el);
        }
      }
    });

    // 3. Force layout / reflow so the browser registers the inverted positions without transition
     
    document.body.offsetHeight;

    // 4. Play (remove transform and add transition to animate to new position)
    requestAnimationFrame(() => {
      moved.forEach(el => {
        el.style.transform = 'translate(0, 0)';
        el.style.transition = 'transform 0.4s cubic-bezier(0.2, 0.8, 0.2, 1)';

        // Clear transition after animation to prevent layout thrashing on window resize
        el._flipTimeout = setTimeout(() => {
          el.style.transition = 'none';
          el.style.transform = 'none';
        }, 450);
      });
    });

    // Save for next render
    prevRectsRef.current = currentRects;
  }, [flattenedDisplay, isModern, isSearching]);

  const renderLinkCells = (sectionLinks, startIndex = 0, showLabelChip = true, sectionKey = '', gridClassName = '', gridStyle = {}) => {
    if (sectionLinks.length === 0) {
      return <p className="section-empty">No items yet</p>;
    }

    return (
      <div className={`list-container ${gridClassName}`.trim()} style={gridStyle}>
        {sectionLinks.map((link, localIndex) => {
          const index = startIndex + localIndex;
          const globalIndex = findItemPosition(link.id);
          const previousEntry = globalIndex > 0 ? flattenedDisplay[globalIndex - 1] : null;
          const nextEntry = globalIndex < flattenedDisplay.length - 1 ? flattenedDisplay[globalIndex + 1] : null;
          const writable = sharing.canWrite(link);
          const canReorder = !isSearching && sectionLinks.every(sharing.canWrite);
          const canMoveUp = canReorder && globalIndex > 0 && previousEntry && previousEntry.sectionKey === sectionKey;
          const canMoveDown = canReorder && globalIndex < flattenedDisplay.length - 1 && nextEntry && nextEntry.sectionKey === sectionKey;

          // Drag & drop handlers (modern only)
          const dragHandlers = isModern && canReorder ? {
            draggable: true,
            onDragStart: (e) => {
              dragSourceRef.current = { id: link.id, sectionKey }; // no globalIndex here — recalc at drop
              dragOverPosRef.current = null;
              e.dataTransfer.effectAllowed = 'move';
              e.dataTransfer.setData('text/plain', link.id);
              setTimeout(() => e.target.classList.add('dragging'), 0);
            },
            onDragEnd: (e) => {
              e.target.classList.remove('dragging');
              setDragOverId(null);
              setDragOverPos(null);
              dragOverPosRef.current = null;
              dragSourceRef.current = null;
            },
            onDragOver: (e) => {
              e.preventDefault();
              if (!dragSourceRef.current || dragSourceRef.current.id === link.id) return;
              if (dragSourceRef.current.sectionKey !== sectionKey) return;
              const rect = e.currentTarget.getBoundingClientRect();
              const midY = rect.top + rect.height / 2;
              const pos = e.clientY < midY ? 'before' : 'after';
              dragOverPosRef.current = pos;  // always-current, no closure staleness
              setDragOverId(link.id);
              setDragOverPos(pos);
            },
            onDragLeave: (e) => {
              if (!e.currentTarget.contains(e.relatedTarget)) {
                setDragOverId(null);
                setDragOverPos(null);
                // Don't reset dragOverPosRef — onDrop fires after dragLeave in some browsers
              }
            },
            onDrop: async (e) => {
              e.preventDefault();
              const src = dragSourceRef.current;
              if (!src || src.id === link.id || src.sectionKey !== sectionKey) return;

              const pos = dragOverPosRef.current;

              // Build the section's current ordered id list
              const secEntries = flattenedDisplay.filter(entry => entry.sectionKey === sectionKey);
              const srcSectionIdx = secEntries.findIndex(entry => entry.link.id === src.id);
              const tgtSectionIdx = secEntries.findIndex(entry => entry.link.id === link.id);
              if (srcSectionIdx === -1 || tgtSectionIdx === -1) return;

              // Compute insert position in the section list
              // "before" = insert at tgt index, "after" = insert after tgt index
              let insertAt = pos === 'after' ? tgtSectionIdx + 1 : tgtSectionIdx;
              // After removing src from the list, indices shift if src was before tgt
              if (srcSectionIdx < tgtSectionIdx) insertAt--;

              // Build new order: remove src then insert at computed position
              const ids = secEntries.map(entry => entry.link.id);
              ids.splice(srcSectionIdx, 1);
              ids.splice(insertAt, 0, src.id);

              // No-op guard: check if order actually changed
              const unchanged = ids.every((id, i) => id === secEntries[i]?.link.id);
              if (unchanged) {
                setDragOverId(null); setDragOverPos(null);
                dragOverPosRef.current = null; dragSourceRef.current = null;
                return;
              }

              await performSectionReorder(sectionKey, ids);

              setDragOverId(null);
              setDragOverPos(null);
              dragOverPosRef.current = null;
              dragSourceRef.current = null;
            },
          } : {};

          const isDragTarget = dragOverId === link.id;

          return (
            <React.Fragment key={link.id}>
              <div
                className={`list-item${isDragTarget && dragOverPos === 'before' ? ' drag-over-before' : ''}${isDragTarget && dragOverPos === 'after' ? ' drag-over-after' : ''}`}
                onClick={(e) => handleOpen(e, link)}
                style={{ cursor: isModern ? 'default' : 'pointer' }}
                data-link-id={link.id}
                {...dragHandlers}
              >
                {isModern && canReorder && (
                  <span
                    className="drag-handle"
                    onClick={(e) => e.stopPropagation()}
                    title="Drag to reorder"
                  >
                    <GripVertical size={14} />
                  </span>
                )}
                <div className="item-content">
                  {/* Favicon group: primary + optional alt */}
                  <div className="favicon-group" onClick={e => e.stopPropagation()} style={{ display: 'flex', flexDirection: 'column', gap: '3px', flexShrink: 0 }}>
                    <img
                      src={`https://icon.horse/icon/${link.domain}`}
                      onError={(e) => { e.target.style.display = 'none'; e.target.nextSibling.style.display = 'flex'; }}
                      alt="favicon"
                      className="favicon"
                      onClick={(e) => handleOpen(e, link)}
                      style={{ cursor: 'pointer' }}
                      title={link.domain}
                    />
                    <div className="fallback-icon" style={{ display: 'none', width: '24px', height: '24px', alignItems: 'center', justifyContent: 'center', backgroundColor: '#333', color: '#fff', fontSize: '14px', fontWeight: '700', flexShrink: 0, textTransform: 'uppercase', cursor: 'pointer' }} onClick={(e) => handleOpen(e, link)}>
                      {link.nickname ? link.nickname.charAt(0) : '?'}
                    </div>
                    {link.altUrl && (
                      <img
                        src={`https://icon.horse/icon/${link.altDomain}`}
                        onError={(e) => { e.target.style.opacity = '0.4'; }}
                        alt="alt favicon"
                        className="favicon"
                        onClick={(e) => { e.stopPropagation(); handleOpen(e, { ...link, url: link.altUrl }); }}
                        style={{ cursor: 'pointer', opacity: 0.75 }}
                        title={`Alt: ${link.altDomain}`}
                      />
                    )}
                  </div>

                  <div className="item-text-stack">
                    <span className="item-text">
                      {!isModern && globalIndex < 9 && <span style={{ opacity: 0.5, marginRight: '6px', fontSize: '0.9em' }}>{globalIndex + 1}</span>}
                      {link.nickname}
                    </span>
                    {showLabelChip && link.label && <span className="label-chip">{link.label}</span>}
                    {isCart && link.price && <span className="item-price">{link.price}</span>}
                    {link.description && <span className="item-desc">{link.description}</span>}
                  </div>
                </div>

                <div className="item-actions">
                  {!isModern && (
                    <div className="order-controls" style={{ display: 'flex', flexDirection: 'column', padding: '0 2px', gap: '0px' }}>
                      <button
                        className="icon-btn"
                        aria-label="Move up"
                        onClick={(e) => handleMoveWithinDisplay(e, globalIndex, -1)}
                        disabled={!canMoveUp}
                        style={{ padding: '0px', border: 'none', height: '12px', lineHeight: 1 }}
                      >
                        <ChevronUp size={12} opacity={canMoveUp ? 0.8 : 0.3} />
                      </button>
                      <button
                        className="icon-btn"
                        aria-label="Move down"
                        onClick={(e) => handleMoveWithinDisplay(e, globalIndex, 1)}
                        disabled={!canMoveDown}
                        style={{ padding: '0px', border: 'none', height: '12px', lineHeight: 1 }}
                      >
                        <ChevronDown size={12} opacity={canMoveDown ? 0.8 : 0.3} />
                      </button>
                    </div>
                  )}

                  {isCart && writable && (
                    <button
                      className="icon-btn"
                      onClick={(e) => { e.stopPropagation(); markBought(link.id, new Date()); }}
                      title={words.mark}
                      aria-label={words.mark}
                    >
                      <Check size={14} />
                    </button>
                  )}

                  {writable && (
                  <button
                    className={`icon-btn ${link.isFavorite ? 'favorited' : ''}`}
                    aria-label="Favorite"
                    aria-pressed={Boolean(link.isFavorite)}
                    onClick={(e) => { e.stopPropagation(); toggleFavorite(link.id, link.isFavorite); }}
                  >
                    <Star size={20} fill={link.isFavorite ? 'var(--color-accent)' : 'none'} />
                  </button>
                  )}

                  <button
                    className="icon-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      navigator.clipboard.writeText(link.url);
                      setCopiedId(link.id);
                      setCopiedFading(false);
                      if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current);
                      if (copiedFadeRef.current) clearTimeout(copiedFadeRef.current);
                      copiedTimerRef.current = setTimeout(() => {
                        setCopiedFading(true);
                        copiedFadeRef.current = setTimeout(() => {
                          setCopiedId(null);
                          setCopiedFading(false);
                        }, 300);
                      }, 1200);
                    }}
                    title="Copy URL"
                  >
                    <Copy size={14} />
                  </button>

                  <div className="menu-wrapper">
                    <button
                      className="icon-btn"
                      aria-label="More actions"
                      aria-expanded={activeMenu === link.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (activeMenu === link.id) {
                          setActiveMenu(null);
                          setActiveMenuDirection('down');
                          return;
                        }

                        const triggerRect = e.currentTarget.getBoundingClientRect();
                        const availableBelow = window.innerHeight - triggerRect.bottom - (terminalVisible ? terminalHeight : 0);
                        const estimatedMenuHeight = 132;
                        setActiveMenuDirection(availableBelow < estimatedMenuHeight ? 'up' : 'down');
                        setActiveMenu(link.id);
                      }}
                    >
                      <MoreVertical size={14} />
                    </button>
                    {activeMenu === link.id && (
                      <div className={`dropdown-menu ${activeMenuDirection === 'up' ? 'dropdown-menu-up' : 'dropdown-menu-down'}`} onClick={(e) => e.stopPropagation()}>
                          <button onClick={(e) => handleOpen(e, link, true)}>
                          <ExternalLink size={14} /> New Window
                        </button>
                        {writable && (<>
                        <button onClick={() => requestEdit(link)}>
                          <Edit2 size={14} /> Edit
                        </button>
                        <button className="danger" onClick={() => requestDelete(link.id)}>
                          <Trash2 size={14} /> Delete
                        </button>
                        </>)}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </React.Fragment>
          );
        })}
      </div>
    );
  };

  const shareSectionType = { saved_links: 'links', links: 'links', cart_items: 'cart', reminders: 'reminders' }[collectionName] || 'links';

  return (
    <div className="tab-pane" ref={paneRef}>
      <button 
        type="button"
        ref={toggleBtnRef}
        className="toggle-form-btn" 
        onClick={() => setIsFormOpen(!isFormOpen)}
      >
        {isFormOpen ? ui.toggleForm.close : ui.toggleForm.open}
      </button>

      <div className={`collapsible-form ${isFormOpen ? 'open' : ''}`} ref={formRef} inert={!isFormOpen}>
        <form className="input-group" onSubmit={handleSubmit}>
        <div className="typing-caret-field" data-empty={!nickname}>
          <input
            id="add-nickname"
            maxLength={TITLE_MAX}
            name="add-nickname"
            ref={nicknameInputRef}
            type="text"
            placeholder="Add Nickname"
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
          />
        </div>
        <div className="typing-caret-field" data-empty={!url}>
          <input
            id="add-url"
            name="add-url"
            type="text"
            {...URL_KEYBOARD}
            placeholder="Enter URL"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
          />
        </div>
        <div className="typing-caret-field" data-empty={!altUrl}>
          <input
            id="add-alt-url"
            name="add-alt-url"
            type="text"
            {...URL_KEYBOARD}
            placeholder="Alternate URL (optional)"
            value={altUrl}
            onChange={(e) => setAltUrl(e.target.value)}
          />
        </div>
        {isCart && (
        <div className="typing-caret-field" data-empty={!price}>
          <input
            id="add-price"
            name="add-price"
            type="text"
            maxLength={MAX_PRICE}
            placeholder={words.price}
            value={price}
            onChange={(e) => setPrice(e.target.value)}
          />
        </div>
        )}
        <div className="typing-caret-field" data-empty={!label}>
          <input
            id="add-label"
            maxLength={100}
            name="add-label"
            type="text"
            placeholder="Label"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
          />
        </div>
        <div className="typing-caret-field" data-empty={!description}>
          <textarea
            id="add-description"
            name="add-description"
            placeholder="Description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={1}
            className="meta-input"
          />
        </div>
        <button type="submit" disabled={isSubmitting || !url || !nickname}>Save</button>
        </form>
        <div className="duplicate-note" aria-live="polite">
          {duplicate && ui.list.duplicate.replace('{name}', () => duplicate.nickname || duplicate.url)}
        </div>
        {formError && <p role="alert">{formError}</p>}
      </div>

      <h2 className="tab-title">{title}</h2>
      {actionError && <p role="alert">{actionError}</p>}

      {links.length > 0 && <ListSearch value={search} onChange={setSearch} isActive={isActive} styleMode={styleMode} name={title} />}
      {links.length === 0 && <ListStatus kind={loadStatus === 'ready' ? 'empty' : loadStatus} onAction={() => setIsFormOpen(true)} styleMode={styleMode} />}
      {links.length > 0 && displaySections.length === 0 && <ListStatus kind={isSearching ? 'noMatches' : 'allDone'} styleMode={styleMode} />}

      {displaySections.filter((section) => section.key === 'favorites').map((section) => (
        <section key={section.key} className="section-block favorites-section">
          <h3 className="section-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span>{section.title}</span>
          </h3>
          {renderLinkCells(section.items, 0, true, section.key, 'favorites-grid')}
        </section>
      ))}

      <div className="label-sections-grid">
        {displaySections.filter((section) => section.key !== 'favorites' && section.key !== 'ungrouped').map((section) => {
          const customSections = displaySections.filter(s => s.key !== 'favorites' && s.key !== 'ungrouped');
          const sIndex = customSections.findIndex(s => s.key === section.key);
          const canSectionMoveUp = !isSearching && sIndex > 0;
          const canSectionMoveDown = !isSearching && sIndex !== -1 && sIndex < customSections.length - 1;

          return (
            <section key={section.key} className="section-block label-group-card">
              <h3 className="section-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: 1, minWidth: 0 }}>
                  {editingLabelKey === section.key ? (
                    <input
                      autoFocus
                      value={editingLabelValue}
                      maxLength={100}
                      onChange={e => setEditingLabelValue(e.target.value)}
                      onBlur={() => saveEditLabel(section.key)}
                      onKeyDown={e => {
                        if (e.key === 'Enter') { e.preventDefault(); saveEditLabel(section.key); }
                        if (e.key === 'Escape') { e.preventDefault(); cancelEditLabel(); }
                      }}
                      onClick={e => e.stopPropagation()}
                      style={{
                        background: 'transparent',
                        border: 'none',
                        borderBottom: '1px solid var(--text-muted)',
                        color: 'inherit',
                        font: 'inherit',
                        fontSize: 'inherit',
                        fontWeight: 'inherit',
                        outline: 'none',
                        padding: '0',
                        width: `${Math.max(editingLabelValue.length, 4)}ch`,
                        maxWidth: '160px',
                      }}
                    />
                  ) : (
                    <span
                      title={sharing.canRename(section.label) ? 'Click to rename' : undefined}
                      style={{ cursor: sharing.canRename(section.label) ? 'text' : 'default' }}
                      onClick={e => { e.stopPropagation(); if (sharing.canRename(section.label)) startEditLabel(section.key, section.title); }}
                    >{section.title}</span>
                  )}

                  {/* Shared badge */}
                  {sharing.labelOf(section.label)?.isShared && (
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
                      {isModern && Object.keys(sharing.labelOf(section.label).members || {}).length > 1
                        ? ui.share.badgeCount.replace('{n}', Object.keys(sharing.labelOf(section.label).members).length)
                        : ui.share.badge}
                    </span>
                  )}

                  <div className="order-controls" style={{ display: 'flex', flexDirection: 'column', padding: '0 2px', gap: '0px' }}>
                    <button 
                      type="button"
                      className="icon-btn" 
                      onClick={(e) => handleMoveSection(e, section.label, -1)}
                      disabled={!canSectionMoveUp}
                      style={{ padding: '0px', border: 'none', height: '12px', lineHeight: 1 }}
                      title="Move section up"
                    >
                      <ChevronUp size={12} opacity={canSectionMoveUp ? 0.8 : 0.3} />
                    </button>
                    <button 
                      type="button"
                      className="icon-btn" 
                      onClick={(e) => handleMoveSection(e, section.label, 1)}
                      disabled={!canSectionMoveDown}
                      style={{ padding: '0px', border: 'none', height: '12px', lineHeight: 1 }}
                      title="Move section down"
                    >
                      <ChevronDown size={12} opacity={canSectionMoveDown ? 0.8 : 0.3} />
                    </button>
                  </div>

                  {/* Add item button */}
                  {!sharing.isReadOnly(section.label) && (
                  <button 
                    className="icon-btn" 
                    onClick={(e) => { e.preventDefault(); e.stopPropagation(); setLabel(section.label); setIsFormOpen(true); setScrollTrigger(s => s + 1); }}
                    title={`Add to ${section.title}`}
                    style={{ padding: '4px' }}
                  >
                    <Plus size={16} />
                  </button>
                  )}

                  {/* Delete label button */}
                  {sharing.canDeleteLabel(section.label, allSections.find(({ key }) => key === section.key).items) && (
                  <button
                    className="icon-btn"
                    onClick={(e) => { e.preventDefault(); e.stopPropagation(); requestDeleteLabel(section.key); }}
                    title={`Delete label "${section.title}"`}
                    style={{ padding: '4px', color: 'var(--text-muted)' }}
                  >
                    <Trash2 size={14} />
                  </button>
                  )}

                  {/* Share button */}
                  {isEnabled('shared') && canShareSection(shareSectionType) && (
                  <button
                    className="icon-btn share-trigger"
                    title={ui.share.btn}
                    disabled={sharing.opening === section.label}
                    style={{
                      padding: isModern ? '4px' : '0 4px',
                      fontSize: '0.75rem',
                      color: sharing.labelOf(section.label)?.isShared ? 'var(--color-text-main)' : 'var(--text-muted)',
                      opacity: sharing.opening === section.label ? 0.5 : 1,
                      textTransform: 'var(--text-transform)',
                      transition: 'color 0.2s ease',
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      void attempt(() => sharing.openShare(section.label), ui.share.openFailed);
                    }}
                  >
                    {isModern ? <UserPlus size={14} /> : ui.share.btn}
                  </button>
                  )}
                </div>
              </h3>
              {renderLinkCells(section.items, 0, false, section.key, 'label-links-grid')}
            </section>
          )
        })}
      </div>

      {displaySections.filter((section) => section.key === 'ungrouped').map((section) => (
        <section key={section.key} className="section-block">
          <h3 className="section-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span>{section.title}</span>
          </h3>
          <div className="label-section">
            {renderLinkCells(section.items, 0, false, section.key, 'label-links-grid')}
          </div>
        </section>
      ))}

      {isCart && links.length > 0 && (
        <CompletedReminders
          words={words}
          reminders={bought.map((item) => ({ id: item.id, text: item.price ? `${item.nickname} (${item.price})` : item.nickname, label: item.label, completedAt: item.boughtAt, readOnly: !sharing.canWrite(item), isOthers: !canRestore(item, user?.uid) }))}
          onRestore={(id) => markBought(id, null)}
          onDelete={deleteBought}
          now={Date.now()}
          styleMode={styleMode}
        />
      )}

      {pendingDelete && createPortal(
        <div className="custom-modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setPendingDelete(null); }}>
          <div className="custom-modal">
            <p>Delete completely?</p>
            <div className="modal-actions">
              <button onClick={() => setPendingDelete(null)}>Cancel</button>
              <button className="danger" onClick={confirmDelete}>Delete</button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {pendingDeleteLabel && createPortal(
        <div className="custom-modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setPendingDeleteLabel(null); }}>
          <div className="custom-modal">
            <p>Delete label "{allSections.find(s => s.key === pendingDeleteLabel)?.title || pendingDeleteLabel}"?</p>
            <div className="modal-actions" style={{ flexDirection: 'column', gap: '8px', marginTop: '16px' }}>
              <button className="danger" onClick={() => confirmDeleteLabel(true)} style={{ width: '100%', whiteSpace: 'normal', height: 'auto', padding: '8px' }}>Delete Label & All Items In It</button>
              <button onClick={() => confirmDeleteLabel(false)} style={{ width: '100%', background: 'var(--bg-secondary)', color: 'var(--text-color)', whiteSpace: 'normal', height: 'auto', padding: '8px' }}>Just Delete Label (Ungroup Items)</button>
              <button onClick={() => setPendingDeleteLabel(null)} style={{ width: '100%', marginTop: '4px' }}>Cancel</button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {editingItem && createPortal(
        <div className="custom-modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setEditingItem(null); }}>
          <div className="custom-modal">
            <p style={{marginBottom: "16px"}}>Edit Item</p>
            <form onSubmit={handleEditSave} className="input-group">
               <div className="typing-caret-field" data-empty={!editingItem.nickname}>
                 <input 
                   id="edit-nickname"
                   maxLength={TITLE_MAX}
                   name="edit-nickname"
                   type="text" 
                   value={editingItem.nickname} 
                   onChange={e => setEditingItem({...editingItem, nickname: e.target.value})}
                   placeholder="Nickname"
                 />
               </div>
               <div className="typing-caret-field" data-empty={!editingItem.url}>
                 <input 
                   id="edit-url"
                   name="edit-url"
                   type="text" 
                   {...URL_KEYBOARD}
                   value={editingItem.url} 
                   onChange={e => setEditingItem({...editingItem, url: e.target.value})}
                   placeholder="URL"
                 />
               </div>
               <div className="typing-caret-field" data-empty={!editingItem.altUrl}>
                 <input 
                   id="edit-altUrl"
                   name="edit-altUrl"
                   type="text" 
                   {...URL_KEYBOARD}
                   value={editingItem.altUrl || ''} 
                   onChange={e => setEditingItem({...editingItem, altUrl: e.target.value})}
                   placeholder="Alt URL (optional)"
                 />
               </div>
               {isCart && (
               <div className="typing-caret-field" data-empty={!editingItem.price}>
                 <input
                   id="edit-price"
                   name="edit-price"
                   type="text"
                   maxLength={MAX_PRICE}
                   placeholder={words.price}
                   value={editingItem.price}
                   onChange={(e) => setEditingItem({...editingItem, price: e.target.value})}
                 />
               </div>
               )}
               <div className="typing-caret-field" data-empty={!editingItem.label}>
                 <input 
                   id="edit-label"
                   maxLength={100}
                   name="edit-label"
                   type="text" 
                   value={editingItem.label} 
                   disabled={sharing.isLabelLocked(editingItem.item)}
                   title={sharing.isLabelLocked(editingItem.item) ? ui.share.labelLocked : undefined}
                   onChange={e => setEditingItem({...editingItem, label: e.target.value})}
                   placeholder="Label"
                 />
               </div>
               <div className="typing-caret-field" data-empty={!editingItem.description}>
                 <textarea 
                   id="edit-description"
                   name="edit-description"
                   value={editingItem.description}
                   onChange={e => setEditingItem({...editingItem, description: e.target.value})}
                   rows={2}
                   className="meta-input"
                   placeholder="Description"
                 />
               </div>
               {editError && <p role="alert">{editError}</p>}
               <div className="modal-actions" style={{marginTop: "8px"}}>
                 <button type="button" onClick={() => setEditingItem(null)}>Cancel</button>
                 <button type="submit" className="btn-primary" disabled={!editingItem.nickname.trim()}>Save</button>
               </div>
            </form>
          </div>
        </div>,
        document.body
      )}
      {copiedId && createPortal(
        <div className={`copied-overlay${copiedFading ? ' copied-overlay-out' : ''}`} onClick={() => {
          if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current);
          if (copiedFadeRef.current) clearTimeout(copiedFadeRef.current);
          setCopiedFading(true);
          copiedFadeRef.current = setTimeout(() => { setCopiedId(null); setCopiedFading(false); }, 300);
        }}>
          <span className="copied-overlay-text">link copied!</span>
        </div>,
        document.body
      )}

      {/* Share Modal — mounts when user clicks share on a section header */}
      {isEnabled('shared') && sharing.shareTarget && user && (
        <ShareModal
          label={sharing.shareTarget}
          beforeEnable={sharing.alignItems}
          currentUser={user}
          onClose={sharing.closeShare}
          dbApi={dbApi}
        />
      )}
    </div>
  );
}
