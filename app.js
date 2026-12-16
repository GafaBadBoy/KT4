const USERS = 'https://dummyjson.com/users';
const call = async (tail, signal) => {
  const reply = await fetch(USERS + tail, { signal });
  if (!reply.ok) throw new Error('Получен статус ' + reply.status);
  return reply.json();
};

class ContactBook {
  constructor() {
    this.view = document.querySelector('#list');
    this.input = document.querySelector('#search');
    this.info = document.querySelector('#message');
    this.more = document.querySelector('#more');
    this.offset = 0;
    this.more.addEventListener('click', () => this.update(false));
    this.input.addEventListener('input', () => this.queueSearch());
    this.view.addEventListener('click', event => {
      const row = event.target.closest('[data-id]');
      if (row) this.detail(Number(row.dataset.id));
    });
    this.update(true);
  }

  queueSearch() {
    this.aborter?.abort();
    clearTimeout(this.timer);
    this.more.disabled = true;
    this.timer = setTimeout(() => this.update(true), 400);
  }

  build({ id, firstName, lastName, email, address, image }) {
    const row = document.createElement('div');
    row.dataset.id = id;
    const img = document.createElement('img');
    img.src = image;
    img.alt = '';
    img.width = 52;
    const name = document.createElement('h3');
    name.textContent = lastName + ' ' + firstName;
    const city = document.createElement('span');
    city.textContent = address.city;
    const mail = document.createElement('small');
    mail.textContent = email;
    row.append(img, city, name, mail);
    return row;
  }

  async update(replace) {
    const wanted = this.input.value.trim();
    const controller = new AbortController();
    this.aborter?.abort();
    this.aborter = controller;
    if (replace) {
      this.offset = 0;
      this.view.textContent = '';
    }
    this.more.hidden = wanted.length > 0;
    this.more.disabled = true;
    this.more.textContent = 'Загрузка...';
    this.info.textContent = '';
    const suffix = wanted ? '/search?q=' + encodeURIComponent(wanted) : '?limit=6&skip=' + this.offset;
    try {
      const { users, total } = await call(suffix, controller.signal);
      const fragment = document.createDocumentFragment();
      for (const contact of users) fragment.append(this.build(contact));
      this.view.append(fragment);
      this.offset += users.length;
      this.info.textContent = users.length ? '' : 'Пользователи не найдены';
      this.more.hidden = Boolean(wanted) || this.offset >= total;
    } catch (error) {
      if (!controller.signal.aborted) this.info.textContent = 'Запрос не выполнен. ' + error.message;
    } finally {
      if (this.aborter === controller) {
        this.more.disabled = false;
        this.more.textContent = 'Загрузить ещё';
      }
    }
  }

  async detail(id) {
    const backdrop = document.createElement('div');
    backdrop.className = 'shade';
    const card = document.createElement('section');
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-modal', 'true');
    const closeButton = document.createElement('button');
    closeButton.textContent = 'Закрыть';
    const body = document.createElement('dl');
    body.textContent = 'Загрузка…';
    card.append(closeButton, body);
    backdrop.append(card);
    const escape = event => { if (event.key === 'Escape') dismiss(); };
    const dismiss = () => {
      document.removeEventListener('keydown', escape);
      backdrop.remove();
    };
    backdrop.addEventListener('click', event => { if (event.target === backdrop) dismiss(); });
    closeButton.addEventListener('click', dismiss);
    document.addEventListener('keydown', escape);
    document.body.append(backdrop);
    closeButton.focus();
    try {
      const { phone, age, company, address } = await call('/' + id);
      body.textContent = '';
      for (const [title, value] of Object.entries({
        Телефон: phone, Возраст: age, Компания: company.name, Должность: company.title,
        Адрес: [address.address, address.city, address.country].join(', ')
      })) {
        const label = document.createElement('dt');
        const entry = document.createElement('dd');
        label.textContent = title;
        entry.textContent = value;
        body.append(label, entry);
      }
    } catch (error) { body.textContent = error.message; }
  }
}
new ContactBook();
