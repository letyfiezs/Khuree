import Link from "next/link";
import { notFound } from "next/navigation";
import { getCatalogItem } from "@/lib/catalog";
import { PlayerShell } from "@/components/player-shell";
import { VerticalReels, type VerticalReelItem } from "@/components/vertical-reels";
import { requireAdultAccess, requireDeviceAccess, requireUser } from "@/lib/auth/local-auth";
import { requireContentAccess } from "@/lib/content-access";
import { listMovies } from "@/lib/movies";
import { isVerticalDrama } from "@/lib/vertical-drama";
import { signedR2PlaybackUrl } from "@/lib/r2";
import { canPlayOnDevice } from "@/lib/desktop-playback";
import { headers } from "next/headers";
export const dynamic = "force-dynamic";
export default async function Watch({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const user = await requireUser(`/watch/${slug}`);
  await requireDeviceAccess(user, `/watch/${slug}`);
  const item = await getCatalogItem(slug);
  if (!item) notFound();
  if (!canPlayOnDevice(item.kind, (await headers()).get("user-agent"))) {
    return <main className="watch-page"><div className="watch-note"><b>Энэ киног утаснаас үзнэ үү</b><span>PC дээр зөвхөн олон ангит кино үзэх боломжтой.</span></div></main>;
  }
  await requireContentAccess(user, item);
  if (item.age === "18+") await requireAdultAccess(user, `/watch/${slug}`);
  if (item.age !== "18+" && isVerticalDrama(item) && item.videoKey) {
    const broadVerticalAccess = user.role === "admin" || user.hasVip || (user.canWatch && user.watchPermissions.vertical);
    const candidates = (await listMovies()).filter((candidate) => candidate.status === "published" && candidate.age !== "18+" && isVerticalDrama(candidate) && candidate.videoKey && (broadVerticalAccess || candidate.id === item.id || candidate.isFree));
    const ordered = [item, ...candidates.filter((candidate) => candidate.id !== item.id)].slice(0, 25);
    const reels: VerticalReelItem[] = await Promise.all(ordered.map(async (candidate) => ({
      id: candidate.id,
      slug: candidate.slug,
      title: candidate.title,
      synopsis: candidate.synopsis,
      age: candidate.age,
      posterUrl: candidate.posterUrl,
      videoUrl: await signedR2PlaybackUrl(candidate.videoKey!),
      subtitles: (candidate.subtitles ?? []).map(({ id, label, language, sourceUrl }) => ({ id, label, language, sourceUrl })),
    })));
    return <VerticalReels items={reels} />;
  }
  const seriesEpisodes = item.kind === "series" && item.seriesId
    ? (await listMovies()).filter((episode) => episode.kind === "series" && episode.seriesId === item.seriesId && episode.status === "published").sort((a, b) => (a.seasonNumber ?? 0) - (b.seasonNumber ?? 0) || (a.episodeNumber ?? 0) - (b.episodeNumber ?? 0))
    : [];
  const episodeIndex = seriesEpisodes.findIndex((episode) => episode.id === item.id);
  const nextEpisode = episodeIndex >= 0 ? seriesEpisodes[episodeIndex + 1] : undefined;
  // Entitlement, device and parental checks are complete above. A short-lived
  // R2 URL avoids routing multi-gigabyte video through a Vercel function.
  const videoUrl = item.videoKey ? await signedR2PlaybackUrl(item.videoKey) : undefined;
  return (
    <main className="watch-page">
      <div className="watch-top">
        <Link href={item.kind === "series" && item.seriesId ? `/series/${item.seriesId}` : `/movie/${encodeURIComponent(item.slug)}`}>← Буцах</Link>
        <div>
          <b>{item.title}</b>
          <span>
            {item.kind === "series"
              ? `${item.seasonNumber ?? 1}-р бүлэг · ${item.episodeNumber ?? 1}-р анги`
              : "Бүрэн хэмжээний кино"}
          </span>
        </div>
        <span />
      </div>
      <PlayerShell
        movieId={item.id}
        title={item.title}
        manifestUrl={videoUrl}
        subtitles={item.subtitles}
        recentItem={{ id: item.id, slug: item.slug, title: item.title, posterUrl: item.posterUrl, year: item.year, age: item.age, kind: item.kind, seriesTitle: item.seriesTitle, seasonNumber: item.seasonNumber, episodeNumber: item.episodeNumber, audioLabel: item.audioLabel }}
      />
      {nextEpisode && <Link className="next-episode" href={`/watch/${encodeURIComponent(nextEpisode.slug)}`}><span><small>ДАРААГИЙН АНГИ</small><b>{nextEpisode.title}</b></span><strong>Үзэх ▶</strong></Link>}
      {seriesEpisodes.length > 0 && <section className="watch-episode-list">
        <div className="watch-episode-heading"><span><small>ЦУВРАЛЫН АНГИУД</small><b>Бүх анги</b></span><em>{seriesEpisodes.length} анги</em></div>
        <div>{seriesEpisodes.map((episode) => <Link className={episode.id === item.id ? "current" : ""} href={`/watch/${encodeURIComponent(episode.slug)}`} key={episode.id}>
          <i className={episode.posterUrl ? "has-image" : ""} style={episode.posterUrl ? { backgroundImage: `url(${episode.posterUrl})` } : undefined}>{!episode.posterUrl && (episode.episodeNumber ?? "—")}</i>
          <span><small>{episode.seasonNumber ?? 1}-р бүлэг · {episode.episodeNumber ?? 1}-р анги</small><b>{episode.title}</b></span>
          <strong>{episode.id === item.id ? "ҮЗЭЖ БАЙНА" : "▶"}</strong>
        </Link>)}</div>
      </section>}
      <div className="watch-note">
        <b>{item.videoKey ? "Local secure playback" : "Demo player"}</b>
        <span>
          {item.videoKey
            ? "Видео зөвхөн баталгаажсан хэрэглэгчид range streaming-ээр хүрнэ."
            : "Энэ demo бүтээлд видео файл холбогдоогүй байна."}
        </span>
      </div>
    </main>
  );
}
