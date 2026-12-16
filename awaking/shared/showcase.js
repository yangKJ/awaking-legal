// showcase.js
// Awaking 官网
//
// Created by Condy on 2026/12/16.
//
(() => {
  const hero = document.querySelector('.hero');
  const switcher = hero.querySelector('.switcher');
  const tones = [...hero.querySelectorAll('[data-tone]')];
  switcher.hidden = false;
  switcher.querySelectorAll('button').forEach((button, index) => {
    button.addEventListener('click', () => {
      const next = (Number(hero.dataset.slide) + (index ? 1 : -1) + tones.length) % tones.length;
      hero.dataset.slide = next;
      tones.forEach((label, i) => { label.hidden = i !== next; });
      switcher.querySelector('i').textContent = [next + 1, tones.length]
        .map(number => String(number).padStart(2, '0')).join(' / ');
    });
  });

  const viewer = document.querySelector('#viewer');
  const image = viewer.querySelector('img');
  const original = viewer.querySelector('.viewport a');
  const options = [...viewer.querySelectorAll('[data-choice]')];
  const deviceLinks = [...document.querySelectorAll('[data-device]')];
  const showImage = link => {
    const id = link.dataset.preview;
    const device = deviceLinks.find(item => item.dataset.device === id);
    const name = device?.querySelector('h3').textContent || link.dataset.title;
    viewer.querySelector('#viewer-title').textContent = name;
    viewer.querySelector('.viewer-note').textContent = device?.querySelector('p').textContent || '';
    viewer.querySelector('.viewer-switch').hidden = !device;
    original.classList.toggle('phone', id === 'tool' || id === 'iphone');
    original.href = link.href;
    image.alt = name;
    image.src = link.href;
    options.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.choice === id)));
    if (!viewer.open) viewer.showModal();
  };
  // 保留真实图片链接，支持新窗口及未启用脚本的浏览器。
  if (typeof viewer.showModal === 'function') {
    document.querySelectorAll('a[data-preview]').forEach(link => {
      link.addEventListener('click', event => {
        if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
        event.preventDefault();
        showImage(link);
      });
    });
    viewer.querySelector('.viewer-bar button').addEventListener('click', () => viewer.close());
    viewer.addEventListener('click', event => {
      if (event.target !== viewer) return;
      const { left, top, right, bottom } = viewer.getBoundingClientRect();
      if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) viewer.close();
    });
    options.forEach(button => button.addEventListener('click', () => {
      showImage(deviceLinks.find(link => link.dataset.device === button.dataset.choice));
    }));
    viewer.addEventListener('keydown', event => {
      if (!['ArrowLeft', 'ArrowRight'].includes(event.key) || viewer.querySelector('.viewer-switch').hidden) return;
      event.preventDefault();
      const current = options.findIndex(item => item.getAttribute('aria-pressed') === 'true');
      const next = options[(current + (event.key === 'ArrowRight' ? 1 : -1) + options.length) % options.length];
      next.click();
      next.focus();
    });
  }

  const gallery = document.querySelector('.gallery');
  const works = [...gallery.querySelectorAll('.work')];
  const expand = selected => {
    works.forEach(work => {
      const active = selected === work;
      work.querySelector('button').setAttribute('aria-expanded', String(active));
      work.querySelector('.work-detail').hidden = !active;
    });
  };
  works.forEach(work => {
    const button = work.querySelector('button');
    button.addEventListener('click', () => {
      if (button.getAttribute('aria-expanded') === 'true') work.querySelector('a').click();
      else expand(work);
    });
  });
  gallery.classList.add('enhanced');
  const fromFragment = () => works.find(work => '#' + work.id === location.hash);
  expand(fromFragment() || works[0]);
  window.addEventListener('hashchange', () => {
    const target = fromFragment();
    if (target) expand(target);
  });
})();
