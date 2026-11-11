const worksData = [
  {
    number: '01',
    title: 'コーポレートサイト制作',
    description:
      'ブランド価値を伝えるための情報設計と、丁寧なアニメーションで信頼感のある導線を設計しました。',
    tags: ['Responsive', 'Animation', 'Branding']
  },
  {
    number: '02',
    title: 'ECサイトランディングページ',
    description:
      'CVを意識した見せ方と、フォーム導線の最適化で購入率の向上を目指した設計です。',
    tags: ['Conversion', 'UX', 'Form']
  },
  {
    number: '03',
    title: 'メディアサイト構築',
    description:
      'WordPressでの柔軟な記事管理と、カスタム投稿・カスタムフィールドを活用した運用しやすい構成です。',
    tags: ['WordPress', 'CMS', 'SEO']
  }
];

const faqData = [
  {
    question: '納期はどのくらいですか？',
    answer:
      'ページ数や仕様によりますが、一般的なランディングページであれば約1〜2週間程度で納品可能です。'
  },
  {
    question: 'デザインデータ（Figma / XD / Photoshop）からのコーディングは可能ですか？',
    answer:
      'はい、対応可能です。デザインカンプの再現性を高めた精密なコーディングを行います。'
  },
  {
    question: 'WordPressの構築やカスタマイズも頼めますか？',
    answer:
      'オリジナルテーマの作成からプラグインの導入、更新しやすい管理画面のカスタマイズまで対応しています。'
  }
];

const worksGrid = document.getElementById('worksGrid');
const faqList = document.getElementById('faqList');

function renderWorks() {
  worksGrid.innerHTML = worksData
    .map(
      (item) => `
        <article class="work-card" aria-label="${item.title}">
          <div class="work-thumb">${item.number}</div>
          <div class="work-body">
            <span class="work-number">${item.number}</span>
            <h3>${item.title}</h3>
            <p>${item.description}</p>
            <div class="work-tags">
              ${item.tags.map((tag) => `<span>${tag}</span>`).join('')}
            </div>
          </div>
        </article>
      `
    )
    .join('');
}

function renderFaq() {
  faqList.innerHTML = faqData
    .map(
      (item, index) => `
        <div class="faq-item ${index === 0 ? 'active' : ''}">
          <button class="faq-question" type="button" aria-expanded="${index === 0 ? 'true' : 'false'}">
            <span>${item.question}</span>
            <span class="icon" aria-hidden="true"></span>
          </button>
          <div class="faq-answer">
            <p>${item.answer}</p>
          </div>
        </div>
      `
    )
    .join('');

  const faqButtons = document.querySelectorAll('.faq-question');

  faqButtons.forEach((button) => {
    button.addEventListener('click', () => {
      const item = button.closest('.faq-item');
      const isActive = item.classList.contains('active');

      faqButtons.forEach((btn) => {
        const targetItem = btn.closest('.faq-item');
        targetItem.classList.remove('active');
        btn.setAttribute('aria-expanded', 'false');
      });

      if (!isActive) {
        item.classList.add('active');
        button.setAttribute('aria-expanded', 'true');
      }
    });
  });
}

renderWorks();
renderFaq();
