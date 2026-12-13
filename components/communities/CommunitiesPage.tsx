import Link from 'next/link';
import { AlternativesHeader } from '@/components/alternatives/AlternativesHeader';
import { DirectionalArrow } from '@/components/alternatives/DirectionalArrow';
import { DownloadLink } from '@/components/engagement/DownloadLink';
import shared from '@/components/alternatives/alternatives.module.css';
import { StationVideo } from '@/components/landing/StationVideo';
import { FeatureIcon } from '@/components/shared/FeatureIcon';
import { JourneyNavigation } from '@/components/shared/JourneyNavigation';
import { communitiesCopy } from '@/lib/fed3/communities';
import { fed3, type Locale } from '@/lib/fed3/config';
import { initiativeInstagramUrl, initiativeSignalGroupUrl } from '@/lib/fed3/public-info';
import { stationVideos } from '@/lib/fed3/videos';
import { SiteLinks } from '@/components/shared/SiteLinks';
import { CommunityMotionGraphic } from './CommunityMotionGraphic';
import styles from './communities.module.css';

const sections = ['community-tracks', 'community-journey', 'community-participation', 'community-faq'];
const trackIcons = ['platforms', 'control', 'people'];
const stepIcons = ['features', 'platforms', 'people', 'network'];

export function CommunitiesPage({ locale }: { locale: Locale }) {
  const c = communitiesCopy[locale];
  const routes = fed3.routes[locale];
  const other = locale === 'ar' ? 'en' : 'ar';
  const trackLinks = [routes.alternatives, routes['home-cloud'], '#community-journey'];

  return <div className={`${shared.page} ${styles.page}`}>
    <a className={shared.skip} href="#communities-main">{c.skip}</a>
    <AlternativesHeader
      locale={locale}
      languageHref={fed3.routes[other].communities}
      inDirectory
      navItems={sections.map((id, i) => ({ id, label: c.nav[i] }))}
      navigationId="communities-navigation"
      currentStation="communities"
    />
    <main id="communities-main" tabIndex={-1}>
      <section className={styles.hero} aria-labelledby="communities-heading">
        <div className={styles.heroCopy}>
          <p className={styles.kicker}><bdi>03</bdi>{c.name}</p>
          <h1 id="communities-heading">{c.title[0]}<br /><span>{c.title[1]}</span></h1>
          <p className={styles.lead}>{c.lead}</p>
          <div className={styles.actions}>
            <a className={styles.primary} href={initiativeSignalGroupUrl} target="_blank" rel="noopener noreferrer" data-signal-join>
              {c.joinSignalNow} <span aria-hidden="true">↗</span>
            </a>
            <a className={styles.secondary} href="#community-groups">
              {c.moveGroupAction}<DirectionalArrow />
            </a>
            <a className={styles.instaPill} href={initiativeInstagramUrl} target="_blank" rel="noopener noreferrer">
              <bdi>{c.instagramAction}</bdi> <span aria-hidden="true">↗</span>
            </a>
          </div>
        </div>
        <div className={styles.heroVisual}>
          <StationVideo source={stationVideos.communities} locale={locale} title={c.videoDescription} />
        </div>
      </section>

      <section className={styles.factsSection} aria-labelledby="community-facts-heading" data-community-facts>
        <div className={styles.factsHead}>
          <h2 id="community-facts-heading">{c.factsTitle}</h2>
          <p>{c.factsLead}</p>
        </div>
        <div className={styles.factsGrid}>
          {c.facts.map(item => (
            <article key={item.title} className={styles.factCard}>
              <div className={styles.factTop}>
                <strong className={styles.factValue}><bdi dir="ltr">{item.value}</bdi></strong>
                <span className={styles.factBadge}>{item.badge}</span>
              </div>
              <h3>{item.title}</h3>
              <p>{item.detail}</p>
            </article>
          ))}
        </div>
      </section>

      <CommunityMotionGraphic locale={locale} />

      <section id="community-groups" className={styles.groupsPitch} aria-labelledby="community-groups-heading">
        <div className={styles.factsHead}>
          <h2 id="community-groups-heading">{c.groupsPitchTitle}</h2>
          <p>{c.groupsPitchLead}</p>
        </div>
        <div className={styles.pitchGrid}>
          {c.groupsPitch.map(card => (
            <article key={card.title} className={styles.pitchCard}>
              <span className={styles.pitchTag}>{card.tag}</span>
              <h3>{card.title}</h3>
              <p>{card.detail}</p>
            </article>
          ))}
        </div>
      </section>

      <section className={styles.intro} aria-labelledby="community-intro-heading">
        <span className={styles.introIcon}><FeatureIcon name="people" size={32} /></span>
        <h2 id="community-intro-heading">{c.introTitle}</h2>
        <p>{c.intro}</p>
      </section>

      <section id="community-tracks" className={styles.tracks} aria-labelledby="community-tracks-heading">
        <p className={styles.sectionLabel}><bdi>01</bdi>{c.nav[0]}</p>
        <h2 id="community-tracks-heading">{c.tracksTitle}</h2>
        <div className={styles.trackGrid}>
          {c.tracks.map((track, i) => <article className={styles.track} key={track.title}>
            <div className={styles.trackVisual}>
              <span><FeatureIcon name={trackIcons[i]} size={39} /></span>
              <bdi>0{i + 1}</bdi>
            </div>
            <div className={styles.trackCopy}>
              <h3>{track.title}</h3>
              <p>{track.description}</p>
              <p className={styles.practice}><FeatureIcon name="check" size={17} />{track.practice}</p>
              <Link className={styles.trackLink} href={trackLinks[i]}>{track.action}<DirectionalArrow /></Link>
            </div>
          </article>)}
        </div>
      </section>

      <section id="community-journey" className={styles.journey} aria-labelledby="community-journey-heading">
        <p className={styles.sectionLabel}><bdi>02</bdi>{c.nav[1]}</p>
        <h2 id="community-journey-heading">{c.journeyTitle}</h2>
        <ol className={styles.steps}>
          {c.journey.map(([title, body], i) => <li key={title}>
            <div className={styles.stepMarker}><span><FeatureIcon name={stepIcons[i]} size={26} /></span><bdi>0{i + 1}</bdi></div>
            <h3>{title}</h3>
            <p>{body}</p>
          </li>)}
        </ol>
      </section>

      <section id="community-participation" className={styles.participation} aria-labelledby="community-participation-heading">
        <p className={styles.sectionLabel}><bdi>03</bdi>{c.nav[2]}</p>
        <h2 id="community-participation-heading">{c.participationTitle}</h2>

        <div className={styles.liveSignalCard} data-live-signal>
          <div className={styles.liveSignalBody}>
            <span className={styles.liveSignalBadge}><i aria-hidden="true" />{c.liveSignal.badge}</span>
            <h3>{c.liveSignal.title}</h3>
            <p className={styles.liveAudience}>{c.liveSignal.audience}</p>
            <p>{c.liveSignal.description}</p>
            <div className={styles.liveSignalActions}>
              <a href={initiativeSignalGroupUrl} target="_blank" rel="noopener noreferrer" className={styles.liveJoinBtn}>
                {c.liveSignal.cta} <span aria-hidden="true">↗</span>
              </a>
              <DownloadLink appId="signal" href="https://signal.org/download/" target="_blank" rel="noopener noreferrer" className={styles.liveDownloadLink}>
                {c.liveSignal.downloadHint} <span aria-hidden="true">↗</span>
              </DownloadLink>
            </div>
          </div>
          <div className={styles.liveSignalSteps}>
            <strong>{c.liveSignal.stepsTitle}</strong>
            <ol>
              {c.liveSignal.steps.map(step => <li key={step}>{step}</li>)}
            </ol>
          </div>
        </div>

        <aside className={styles.registration}><span><i aria-hidden="true" />{c.registration}</span><p>{c.registrationDetail}</p><Link className={styles.trackLink} href={routes.contact}>{c.contactAction}<DirectionalArrow /></Link></aside>
        <div className={styles.participationGrid}>
          <article id="community-individuals" className={styles.participationCard}>
            <span><FeatureIcon name="people" size={26} />{c.individualLabel}</span>
            <h3>{c.individualTitle}</h3>
            <p>{c.individualDetail}</p>
            <a className={styles.primary} href="#community-tracks">{c.individualAction}<DirectionalArrow /></a>
          </article>
          <article id="community-organizations" className={styles.participationCard}>
            <span><FeatureIcon name="network" size={26} />{c.organizationLabel}</span>
            <h3>{c.organizationTitle}</h3>
            <p>{c.organizationDetail}</p>
            <Link className={styles.secondary} href={`${routes['home-cloud']}#cloud-readiness`}>{c.organizationAction}<DirectionalArrow /></Link>
          </article>
        </div>
        <div className={styles.participationGrid} data-participation-status>
          <article className={styles.participationCard}><h3>{c.ambassadorsTitle}</h3><p>{c.ambassadorsDetail}</p></article>
          <article className={styles.participationCard}><h3>{c.recognitionTitle}</h3><p>{c.recognitionDetail}</p></article>
        </div>
      </section>

      <section id="community-faq" className={styles.faq} aria-labelledby="community-faq-heading">
        <div>
          <p className={styles.sectionLabel}><bdi>04</bdi>{c.nav[3]}</p>
          <h2 id="community-faq-heading">{c.faqTitle}</h2>
        </div>
        <div className={styles.questions}>
          {c.faqs.map(([question, answer]) => <details key={question}>
            <summary>{question}<span aria-hidden="true" /></summary>
            <p>{answer}</p>
          </details>)}
        </div>
      </section>
      <JourneyNavigation locale={locale} current="communities" currentHref="#communities-main" />
    </main>
    <SiteLinks locale={locale} />
  </div>;
}
