// script.js - Toolist
(() => {
  const STORAGE_KEY = 'toolist.items.v1';

  // DOM
  const form = document.getElementById('add-form');
  const input = document.getElementById('new-input');
  const listEl = document.getElementById('task-list');
  const countEl = document.getElementById('count');
  const filters = Array.from(document.querySelectorAll('.filter'));
  const clearCompletedBtn = document.getElementById('clear-completed');

  // State
  let items = load();
  let currentFilter = 'all';
  let dragSrcIndex = null;

  // init
  render();

  // Event listeners
  form.addEventListener('submit', e => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text) return;
    addItem(text);
    input.value = '';
    input.focus();
  });

  filters.forEach(btn => {
    btn.addEventListener('click', () => {
      filters.forEach(b => {
        b.classList.toggle('active', b === btn);
        b.setAttribute('aria-selected', b === btn ? 'true' : 'false');
      });
      currentFilter = btn.dataset.filter;
      render();
    });
  });

  clearCompletedBtn.addEventListener('click', () => {
    items = items.filter(i => !i.completed);
    save();
    render();
  });

  // Functions
  function addItem(text) {
    const id = cryptoRandomId();
    items.unshift({
      id, text, completed: false, createdAt: Date.now()
    });
    save();
    render();
  }

  function editItem(id, newText) {
    const it = items.find(i => i.id === id);
    if (!it) return;
    it.text = newText;
    save();
    render();
  }

  function toggleComplete(id) {
    const it = items.find(i => i.id === id);
    if (!it) return;
    it.completed = !it.completed;
    save();
    render();
  }

  function removeItem(id) {
    items = items.filter(i => i.id !== id);
    save();
    render();
  }

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch (err) {
      console.error('Could not save', err);
    }
  }

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return sampleItems();
      return JSON.parse(raw);
    } catch (err) {
      console.error('Load error', err);
      return sampleItems();
    }
  }

  function sampleItems() {
    return [
      { id: cryptoRandomId(), text: 'Inspect drill bit set', completed: false, createdAt: Date.now() - 1000*60*60 },
      { id: cryptoRandomId(), text: 'Buy replacement screws', completed: false, createdAt: Date.now() - 1000*60*10 },
      { id: cryptoRandomId(), text: 'Label toolbox', completed: true, createdAt: Date.now() - 1000*60*60*24 }
    ];
  }

  // Render
  function render() {
    // Filter
    const visible = items.filter(i => {
      if (currentFilter === 'active') return !i.completed;
      if (currentFilter === 'completed') return i.completed;
      return true;
    });

    // Clear
    listEl.innerHTML = '';
    if (visible.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'empty';
      empty.style.padding = '18px';
      empty.style.color = 'var(--muted)';
      empty.textContent = 'No items — add something to get started';
      listEl.appendChild(empty);
    } else {
      visible.forEach((item, idx) => {
        const li = createTaskElement(item, idx);
        listEl.appendChild(li);
      });
    }

    // Count
    const activeCount = items.filter(i => !i.completed).length;
    countEl.textContent = `${activeCount} item${activeCount !== 1 ? 's' : ''}`;

    // Accessibility: ensure focus remains reasonable
  }

  // Create DOM for a task
  function createTaskElement(item, idx) {
    const li = document.createElement('li');
    li.className = 'task';
    li.draggable = true;
    li.dataset.id = item.id;
    li.dataset.index = idx;

    // Drag events
    li.addEventListener('dragstart', ev => {
      li.classList.add('dragging');
      dragSrcIndex = items.findIndex(it => it.id === item.id);
      ev.dataTransfer.effectAllowed = 'move';
    });
    li.addEventListener('dragend', () => {
      li.classList.remove('dragging');
      dragSrcIndex = null;
      save();
      render();
    });
    li.addEventListener('dragover', ev => {
      ev.preventDefault();
      ev.dataTransfer.dropEffect = 'move';
      const overEl = ev.currentTarget;
      const overId = overEl.dataset.id;
      if (!overId || dragSrcIndex === null) return;
      const targetIndex = items.findIndex(it => it.id === overId);
      if (targetIndex === dragSrcIndex) return;
      // reorder in-memory immediately for live feedback
      const [moved] = items.splice(dragSrcIndex, 1);
      items.splice(targetIndex, 0, moved);
      dragSrcIndex = targetIndex;
      render();
    });

    // checkbox
    const checkWrap = document.createElement('label');
    checkWrap.className = 'check';
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = item.completed;
    cb.setAttribute('aria-label', `Mark "${item.text}" as ${item.completed ? 'incomplete' : 'complete'}`);
    cb.addEventListener('change', () => toggleComplete(item.id));
    checkWrap.appendChild(cb);

    // label / text
    const label = document.createElement('div');
    label.className = 'label';
    if (item.completed) label.classList.add('completed');
    label.tabIndex = 0;
    label.textContent = item.text;

    // double click to edit
    label.addEventListener('dblclick', () => startEdit(label, item));

    // keyboard: Enter or Space to toggle; Escape in edit handled separately
    label.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        toggleComplete(item.id);
      } else if (e.key === 'F2') {
        startEdit(label, item);
      } else if (e.key === 'Delete') {
        removeItem(item.id);
      }
    });

    // actions
    const actions = document.createElement('div');
    actions.className = 'actions';

    // edit button
    const editBtn = document.createElement('button');
    editBtn.className = 'icon-btn';
    editBtn.title = 'Edit';
    editBtn.innerHTML = '✎';
    editBtn.addEventListener('click', () => startEdit(label, item));

    // delete button
    const delBtn = document.createElement('button');
    delBtn.className = 'icon-btn';
    delBtn.title = 'Delete';
    delBtn.innerHTML = '🗑';
    delBtn.addEventListener('click', () => {
      if (confirm('Delete this item?')) removeItem(item.id);
    });

    actions.appendChild(editBtn);
    actions.appendChild(delBtn);

    li.appendChild(checkWrap);
    li.appendChild(label);
    li.appendChild(actions);

    return li;
  }

  function startEdit(labelEl, item) {
    const parent = labelEl.parentElement;
    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'edit-input';
    input.value = item.text;
    input.setAttribute('aria-label', `Edit ${item.text}`);
    // replace label with input
    parent.replaceChild(input, labelEl);
    input.focus();
    // select the text for convenience
    input.setSelectionRange(0, input.value.length);

    function commit() {
      const newVal = input.value.trim();
      if (!newVal) {
        // if empty, confirm delete
        if (confirm('Empty text — delete item?')) removeItem(item.id);
        else render();
        return;
      }
      editItem(item.id, newVal);
    }
    input.addEventListener('blur', commit);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        commit();
      } else if (e.key === 'Escape') {
        render();
      }
    });
  }

  // small helper: secure random id
  function cryptoRandomId() {
    // fallback if crypto unavailable
    if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
    return 'id-' + Math.random().toString(36).slice(2, 9);
  }
})();
