/**
 * Legal copy describing what the site actually does (Google sign-in for the
 * chat room, contact form, Smart Talk logs, Cloudflare hosting/analytics).
 * Update the effective date whenever the substance changes.
 */
export type LegalDoc = {
  title: string;
  effective: string;
  intro: string;
  sections: { heading: string; body: string[] }[];
};

export const EFFECTIVE = "2026-10-26";

export const LEGAL: Record<"privacy" | "terms", Record<"en" | "id", LegalDoc>> = {
  privacy: {
    en: {
      title: "Privacy Policy",
      effective: "Effective date",
      intro: "This policy explains what badryansahbangsawan.my.id collects, why, and how you can ask for it to be removed. The site is a personal portfolio run by Badryansah Bangsawan.",
      sections: [
        {
          heading: "What is collected",
          body: [
            "Chat room: when you sign in with Google, the site stores your Google name, email address and profile picture, plus the messages and reactions you post. Your email is never shown to other visitors.",
            "Contact form: your name, email address and message are stored so they can be answered, and forwarded by email to the site owner.",
            "Smart Talk: the questions you ask and the AI's answers are logged (without your name or email) to improve answers and spot misuse. Feedback buttons record whether an answer helped.",
            "Basic technical data such as IP address and browser are processed by Cloudflare to serve the site, prevent abuse (rate limits, Turnstile) and produce privacy-first analytics without cookies.",
          ],
        },
        {
          heading: "How it is used",
          body: [
            "Only to run the features above: showing chat messages, replying to your contact messages, notifying you by email when someone replies to you in the chat, answering Smart Talk questions and keeping the site safe. Your data is not sold or used for advertising.",
          ],
        },
        {
          heading: "Services involved",
          body: [
            "Cloudflare (hosting, database, storage, email delivery, analytics, Turnstile), Google (sign-in), the AI gateway used by Smart Talk, and Spotify, GitHub and Monkeytype for the public statistics shown on the dashboard. Each provider processes data under its own privacy policy.",
          ],
        },
        {
          heading: "Cookies and storage",
          body: [
            "A sign-in session cookie is set only if you sign in. Your theme choice and the current Smart Talk conversation are kept in your browser's local/session storage and never leave your device unless you send a question.",
          ],
        },
        {
          heading: "Retention and your choices",
          body: [
            "You can delete your own chat messages at any time. To have your chat account, messages or contact messages removed, email badryansah99@gmail.com and they will be deleted within 30 days.",
          ],
        },
        {
          heading: "Contact",
          body: ["Questions about this policy: badryansah99@gmail.com."],
        },
      ],
    },
    id: {
      title: "Kebijakan Privasi",
      effective: "Berlaku sejak",
      intro: "Kebijakan ini menjelaskan data apa yang dikumpulkan badryansahbangsawan.my.id, untuk apa, dan bagaimana kamu bisa meminta penghapusannya. Situs ini adalah portofolio pribadi milik Badryansah Bangsawan.",
      sections: [
        {
          heading: "Data yang dikumpulkan",
          body: [
            "Ruang obrolan: saat kamu masuk dengan Google, situs menyimpan nama, alamat email, dan foto profil Google kamu, serta pesan dan reaksi yang kamu kirim. Email kamu tidak pernah ditampilkan ke pengunjung lain.",
            "Formulir kontak: nama, email, dan pesanmu disimpan agar bisa dibalas, lalu diteruskan lewat email ke pemilik situs.",
            "Smart Talk: pertanyaan dan jawaban AI dicatat (tanpa nama atau email) untuk memperbaiki jawaban dan mencegah penyalahgunaan. Tombol umpan balik mencatat apakah jawaban membantu.",
            "Data teknis dasar seperti alamat IP dan browser diproses oleh Cloudflare untuk menyajikan situs, mencegah penyalahgunaan (batas permintaan, Turnstile), dan analitik yang menjaga privasi tanpa cookie.",
          ],
        },
        {
          heading: "Penggunaan data",
          body: [
            "Hanya untuk menjalankan fitur di atas: menampilkan pesan obrolan, membalas pesan kontak, memberi tahu kamu lewat email saat ada yang membalas di obrolan, menjawab Smart Talk, dan menjaga keamanan situs. Data tidak dijual atau dipakai untuk iklan.",
          ],
        },
        {
          heading: "Layanan yang terlibat",
          body: [
            "Cloudflare (hosting, database, penyimpanan, pengiriman email, analitik, Turnstile), Google (masuk akun), gateway AI untuk Smart Talk, serta Spotify, GitHub, dan Monkeytype untuk statistik publik di dasbor. Setiap penyedia memproses data sesuai kebijakan privasinya masing-masing.",
          ],
        },
        {
          heading: "Cookie dan penyimpanan",
          body: [
            "Cookie sesi hanya dipasang jika kamu masuk. Pilihan tema dan percakapan Smart Talk yang sedang berjalan disimpan di browser kamu dan tidak dikirim ke mana pun kecuali saat kamu mengirim pertanyaan.",
          ],
        },
        {
          heading: "Penyimpanan dan pilihanmu",
          body: [
            "Kamu bisa menghapus pesan obrolanmu kapan saja. Untuk menghapus akun obrolan, pesan, atau pesan kontak, kirim email ke badryansah99@gmail.com dan data akan dihapus dalam 30 hari.",
          ],
        },
        {
          heading: "Kontak",
          body: ["Pertanyaan tentang kebijakan ini: badryansah99@gmail.com."],
        },
      ],
    },
  },
  terms: {
    en: {
      title: "Terms of Service",
      effective: "Effective date",
      intro: "By using badryansahbangsawan.my.id you agree to these terms. If you don't agree, please don't use the interactive features.",
      sections: [
        {
          heading: "The site",
          body: [
            "This is a personal portfolio showing Badryansah Bangsawan's projects, skills and experience. Content is provided as-is for information; it may change or be removed at any time.",
          ],
        },
        {
          heading: "Your content",
          body: [
            "You are responsible for what you post in the chat room or send through the contact form. Don't post spam, harassment, illegal content or other people's personal data.",
            "Messages may be moderated: hidden, deleted, pinned or flagged, and accounts may be blocked from the chat, at the site owner's discretion.",
          ],
        },
        {
          heading: "Smart Talk",
          body: [
            "Smart Talk answers are generated by AI from information on this site and can be wrong. Don't rely on them for anything important — contact Badryansah directly instead.",
          ],
        },
        {
          heading: "Intellectual property",
          body: [
            "Original code, design and content on this site belong to Badryansah Bangsawan unless stated otherwise. Project screenshots and third-party marks belong to their respective owners and are shown for portfolio purposes only.",
          ],
        },
        {
          heading: "Third-party data",
          body: [
            "Dashboard statistics come from Spotify, GitHub and Monkeytype through their public or authorised APIs and remain subject to their own terms.",
          ],
        },
        {
          heading: "Contact",
          body: ["Questions about these terms: badryansah99@gmail.com."],
        },
      ],
    },
    id: {
      title: "Ketentuan Layanan",
      effective: "Berlaku sejak",
      intro: "Dengan menggunakan badryansahbangsawan.my.id kamu menyetujui ketentuan ini. Jika tidak setuju, mohon jangan gunakan fitur interaktifnya.",
      sections: [
        {
          heading: "Tentang situs",
          body: [
            "Situs ini adalah portofolio pribadi yang menampilkan proyek, keahlian, dan pengalaman Badryansah Bangsawan. Konten disediakan apa adanya sebagai informasi dan dapat berubah atau dihapus kapan saja.",
          ],
        },
        {
          heading: "Kontenmu",
          body: [
            "Kamu bertanggung jawab atas apa yang kamu kirim di ruang obrolan atau formulir kontak. Jangan mengirim spam, pelecehan, konten ilegal, atau data pribadi orang lain.",
            "Pesan dapat dimoderasi — disembunyikan, dihapus, disematkan, atau ditandai — dan akun dapat diblokir dari obrolan atas kebijakan pemilik situs.",
          ],
        },
        {
          heading: "Smart Talk",
          body: [
            "Jawaban Smart Talk dibuat oleh AI dari informasi di situs ini dan bisa keliru. Jangan mengandalkannya untuk hal penting — hubungi Badryansah langsung.",
          ],
        },
        {
          heading: "Hak kekayaan intelektual",
          body: [
            "Kode, desain, dan konten asli di situs ini milik Badryansah Bangsawan kecuali dinyatakan lain. Tangkapan layar proyek dan merek pihak ketiga milik pemiliknya masing-masing dan ditampilkan hanya untuk keperluan portofolio.",
          ],
        },
        {
          heading: "Data pihak ketiga",
          body: [
            "Statistik dasbor berasal dari Spotify, GitHub, dan Monkeytype melalui API publik atau resmi dan tunduk pada ketentuan masing-masing.",
          ],
        },
        {
          heading: "Kontak",
          body: ["Pertanyaan tentang ketentuan ini: badryansah99@gmail.com."],
        },
      ],
    },
  },
};
