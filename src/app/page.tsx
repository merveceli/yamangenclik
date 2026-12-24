import Link from "next/link";
import { redirect } from "next/navigation";
import { getStudentSession } from "@/lib/auth/student-session";
import {
  createSupabaseAdminClient,
  createSupabaseServerClient,
  isSupabaseConfigured,
} from "@/lib/supabase/server";
import StudentLoginForm from "@/components/StudentLoginForm";
import SchoolLogo from "@/components/SchoolLogo";
import { TR } from "@/content/tr";
import styles from "./page.module.css";

export const dynamic = "force-dynamic";

const FEATURES = [
  {
    title: "Kelime Defteri",
    text: "Ünite kelimelerini kaydet, tekrar et ve kendi listenle çalış.",
    tone: "gold",
  },
  {
    title: "Oyunlar",
    text: "Kısa oyunlarla kelimeyi hatırla, puan topla ve pratik yap.",
    tone: "violet",
  },
  {
    title: "Etkinlikler",
    text: "Öğretmeninin açtığı çalışmaları zamanında tamamla.",
    tone: "ice",
  },
  {
    title: "İlerleme",
    text: "Hangi ünitede olduğunu ve ne kadar ilerlediğini gör.",
    tone: "gold",
  },
] as const;

const STATS = [
  { value: "5", label: "Sınıf düzeyi" },
  { value: "2", label: "Aktif şube" },
  { value: "EN", label: "English Studio" },
  { value: "Okul", label: "Yalnızca öğrenciler" },
] as const;

const EVENTS = [
  {
    tag: "Ünite",
    title: "Yeni kelime seti",
    text: "Bu haftanın kelimeleri defterine eklendi.",
  },
  {
    tag: "Oyun",
    title: "Hızlı eşleştirme",
    text: "Kısa bir turla bildiğin kelimeleri pekiştir.",
  },
  {
    tag: "Etkinlik",
    title: "Sınıf çalışması",
    text: "Öğretmeninin paylaştığı görevi panelden aç.",
  },
] as const;

export default async function HomePage() {
  const existingStudent = await getStudentSession();
  if (existingStudent) {
    redirect("/panel");
  }

  const configured = isSupabaseConfigured();
  let classes: Array<{ id: string; name: string; label: string | null }> = [];

  if (configured) {
    try {
      const client = process.env.SUPABASE_SERVICE_ROLE_KEY
        ? createSupabaseAdminClient()
        : await createSupabaseServerClient();
      const { data } = await client
        .from("classes")
        .select("id, name, label")
        .eq("is_active", true)
        .order("name", { ascending: true });
      classes = data ?? [];
    } catch {
      classes = [];
    }
  }

  return (
    <main className={styles.page}>
        <div className={styles.backdrop} aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/okul-bg.jpg"
          alt=""
          className={styles.backdropPhoto}
        />
        <div className={styles.backdropWash} />
        <div className={styles.orbGold} />
        <div className={styles.orbViolet} />
        <div className={styles.orbIce} />
      </div>

      <header className={styles.nav}>
        <div className={styles.navInner}>
          <input
            id="home-nav"
            type="checkbox"
            className={styles.navToggle}
            aria-label="Menüyü aç"
          />

          <div className={styles.brand}>
            <SchoolLogo size="sm" onDark />
            <div className={styles.brandText}>
              <span className={styles.brandName}>{TR.brand.academy}</span>
              <span className={styles.brandMeta}>
                {TR.brand.module} · {TR.brand.gradeLabel}
              </span>
            </div>
          </div>

          <nav className={styles.navLinks} aria-label="Sayfa bölümleri">
            <a href="#ozellikler">Özellikler</a>
            <a href="#etkinlikler">Etkinlikler</a>
            <a href="#basla">Giriş</a>
          </nav>

          <div className={styles.navActions}>
            <label htmlFor="home-nav" className={styles.burger}>
              <span />
              <span />
              <span />
            </label>
            <a href="#ara" className={styles.iconBtn} aria-label="Arama çubuğuna git">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="11" cy="11" r="6.5" />
                <path d="M16 16.5L20 20.5" />
              </svg>
            </a>
            <Link href="/ogretmen/giris" className={styles.pill}>
              {TR.login.teacherLink}
            </Link>
          </div>
        </div>
      </header>

      <section className={styles.hero}>
        <div className={styles.heroCopy}>
          <p className={styles.kicker}>
            <span className={styles.kickerDot} />
            {TR.brand.schoolBadge}
          </p>
          <h1>
            {TR.brand.academy}
            <span>{TR.brand.module}</span>
          </h1>
          <p className={styles.lead}>{TR.login.schoolCardNote}</p>
          <div className={styles.heroActions}>
            <a href="#basla" className={styles.btnSolid}>
              Öğrenci girişi
            </a>
            <Link href="/ogretmen/giris" className={styles.btnGhost}>
              {TR.login.teacherLink}
            </Link>
          </div>
        </div>

        <div className={styles.heroStage} id="basla">
          <div className={styles.stageGlow} aria-hidden="true" />
          <StudentLoginForm classes={classes} configured={configured} />
        </div>
      </section>

      <section className={styles.searchBand} id="ara" aria-label="Keşfet">
        <div className={styles.searchPill}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="11" cy="11" r="6.5" />
            <path d="M16 16.5L20 20.5" />
          </svg>
          <input
            type="search"
            readOnly
            placeholder="Kelime, oyun veya etkinlik ara"
            aria-label="Arama (yakında)"
          />
          <div className={styles.filters}>
            <span>Kelime</span>
            <span>Oyun</span>
            <span>Etkinlik</span>
          </div>
        </div>
      </section>

      <section className={styles.section} id="ozellikler">
        <header className={styles.sectionHead}>
          <h2>Stüdyoda neler var</h2>
          <p>5. sınıf İngilizce çalışması için okul içi araçlar.</p>
        </header>
        <div className={styles.cardGrid}>
          {FEATURES.map((item) => (
            <article
              key={item.title}
              className={`${styles.glassCard} ${styles[item.tone]}`}
            >
              <span className={styles.cardMark} aria-hidden="true" />
              <h3>{item.title}</h3>
              <p>{item.text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className={styles.stats} aria-label="Özet">
        {STATS.map((item) => (
          <div key={item.label} className={styles.stat}>
            <strong>{item.value}</strong>
            <span>{item.label}</span>
          </div>
        ))}
      </section>

      <section className={styles.section} id="etkinlikler">
        <header className={styles.sectionHead}>
          <h2>Son eklenenler</h2>
          <p>Giriş yaptıktan sonra panelinden açılır.</p>
        </header>
        <div className={styles.eventRow}>
          {EVENTS.map((item) => (
            <article key={item.title} className={styles.eventCard}>
              <span className={styles.eventTag}>{item.tag}</span>
              <h3>{item.title}</h3>
              <p>{item.text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className={styles.tribute} aria-label="Bir Vefa Notu">
        <div className={styles.tributeCard}>
          <h2>Bir Vefa Notu</h2>
          <p>
            Bir zamanlar bu okulun sıralarında ben de bir öğrenci olarak otururdum; şimdi aynı koridorlarda bir abla ve veli olarak yürüyorum. Bu küçük platform, hem yolumu aydınlatan kıymetli hocama duyduğum vefa borcunun bir nişanesi hem de bu sıralardan geçen tüm küçük kardeşlerime bir hediyedir. Öğrenmenin heyecanı hiç sönmesin.
          </p>
        </div>
      </section>

      <section className={styles.cta}>
        <div className={styles.ctaGlow} aria-hidden="true" />
        <div className={styles.ctaCopy}>
          <h2>Sınıfınla İngilizceye devam et</h2>
          <p>{TR.brand.schoolFull}</p>
        </div>
        <a href="#basla" className={styles.btnSolid}>
          Girişe dön
        </a>
      </section>
    </main>
  );
}
