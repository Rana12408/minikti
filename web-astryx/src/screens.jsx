import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { AlertDialog } from '@astryxdesign/core/AlertDialog';
import { AspectRatio } from '@astryxdesign/core/AspectRatio';
import { BottomSheet } from '@astryxdesign/core/BottomSheet';
import { Button } from '@astryxdesign/core/Button';
import { ClickableCard } from '@astryxdesign/core/ClickableCard';
import { DateInput } from '@astryxdesign/core/DateInput';
import { Dialog } from '@astryxdesign/core/Dialog';
import { Grid } from '@astryxdesign/core/Grid';
import { HStack } from '@astryxdesign/core/HStack';
import { IconButton } from '@astryxdesign/core/IconButton';
import { Layout, LayoutContent, LayoutFooter, LayoutHeader } from '@astryxdesign/core/Layout';
import { List, ListItem } from '@astryxdesign/core/List';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { Slider } from '@astryxdesign/core/Slider';
import { Switch } from '@astryxdesign/core/Switch';
import { Heading, Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { useToast } from '@astryxdesign/core/Toast';
import { VStack } from '@astryxdesign/core/VStack';
import { Theme } from '@astryxdesign/core/theme';
import * as app from './engine.js';
import { longDate, today, yearOf } from '../../web/src/util.js';
import { minikti } from './theme.js';
import { icon } from './icons.jsx';

const decode = (s) => s.replace(/&quot;/g, '"').replace(/&amp;/g, '&');
const useView = () => useSyncExternalStore(app.subscribe, app.getView);

export function App() {
  const view = useView(), canvas = useRef(null), toast = useToast();
  useEffect(() => {
    app.onNotice((body, type = 'info') => toast({ body, type, uniqueID: body }));
    app.start(canvas.current);
  }, []);
  const Screen = { hello: Hello, cal: Calendar, photos: Photos, form: Form, align: Align, film: FilmScreen, share: Share, plus: Plus }[view.screen];
  return (
    <div id="phone">
      <canvas id="cv" ref={canvas} tabIndex={-1} role="img" aria-label="Fotoğraf takvimi" />
      {view.phase === 'ready' ? <Screen key={view.screen} view={view} /> : <Loading view={view} />}
      {view.phase === 'ready' && <Sheets view={view} />}
      {view.exporting && <Exporting view={view} />}
    </div>
  );
}

function Loading({ view }) {
  return (
    <div className="screen paper center">
      <VStack gap={4} hAlign="center" padding={8}>
        <Heading level={1} type="display-1" color="accent">Minikti</Heading>
        {view.phase === 'failed'
          ? <Text justify="center">Açılırken bir sorun oldu. Uygulamayı kapatıp yeniden aç.</Text>
          : <div className="wide"><ProgressBar label="Fotoğraflar açılıyor" isLabelHidden value={view.loaded} /></div>}
      </VStack>
    </div>
  );
}

const Panel = ({ children }) => <div className="panel"><VStack gap={4} paddingInline={5} paddingBlockStart={6}>{children}</VStack></div>;

/** Geri düğmeli sayfa: başlık üstte, asıl düğme altta sabit. */
function Page({ title, onBack, backIcon = 'back', action, footer, children }) {
  return (
    <div className="screen paper">
      <Layout
        header={<LayoutHeader><HStack gap={3} vAlign="center" className="safe-top">
          <IconButton label="Geri" variant="ghost" icon={icon(backIcon, 'lg')} onClick={onBack} />
          <div className="grow"><Heading level={2}>{title}</Heading></div>
          {action}
        </HStack></LayoutHeader>}
        content={<LayoutContent>{children}</LayoutContent>}
        footer={footer && <LayoutFooter hasDivider><VStack gap={2} className="safe-bottom">{footer}</VStack></LayoutFooter>}
      />
    </div>
  );
}

function Hello() {
  return (
    <div className="screen over">
      <Panel>
        <Heading level={1} type="display-1" color="accent">Minikti</Heading>
        <Text type="large">Zamanla değişen ne varsa fotoğraflarını seç. Takvimin ve dünden bugüne filmin telefonunda hazırlansın.</Text>
        <VStack gap={2} className="safe-bottom">
          <Button label="İlk takvimini yap" variant="primary" size="lg" onClick={() => app.startForm(null)} />
          <Text type="supporting" justify="center">Fotoğrafların telefonunda kalır, hiçbir yere gönderilmez.</Text>
        </VStack>
      </Panel>
    </div>
  );
}

function Calendar({ view }) {
  const { album, page } = view, { photo, title, detail } = app.pageText(view);
  const n = album.photos.length, every = Math.ceil(n / 60);
  let last;
  const ticks = Array.from({ length: n + 1 }, (_, i) => {
    const date = album.photos[i]?.date, year = date && yearOf(date), first = year && year !== last;
    last = year;
    return i % every && i !== n && !first ? null : { i, first };
  }).filter(Boolean);
  const near = ticks.reduce((a, b) => (Math.abs(b.i - page) < Math.abs(a.i - page) ? b : a));
  return (
    <div className="screen over">
      <HStack justify="between" className="topbar">
        <IconButton label="Takvimlerim" elevation="med" icon={icon('menu')} onClick={() => app.openSheet('menu')} />
        <IconButton label="Bütün fotoğraflar" elevation="med" icon={icon('grid')} onClick={() => app.show('photos')} />
      </HStack>
      <div id="under" ref={app.setUnder}>
        <VStack gap={1} hAlign="center">
          <Heading level={2} justify="center">{title}</Heading>
          <Text type="supporting">{detail}</Text>
          <div className="rule">
            {ticks.map((t) => <i key={t.i} className={`${t.first ? 'y' : ''} ${t === near ? 'on' : ''}`} style={{ left: `${1 + (t.i / n) * 98}%` }} />)}
            <input type="range" min="0" max={n} value={page} aria-label="Takvim sayfası" aria-valuetext={title} onChange={(e) => app.flyTo(+e.target.value)} />
          </div>
          <HStack gap={2} className="wide">
            {photo && <IconButton label="Yeni fotoğraf çek" size="lg" elevation="med" icon={icon('camera', 'lg')} onClick={app.takePhoto} />}
            {!photo && <IconButton label="Filmi izle" size="lg" elevation="med" icon={icon('play', 'lg')} onClick={() => app.show('film')} />}
            <div className="grow">
              <Button width="100%" variant="primary" size="lg" elevation="med"
                label={photo ? 'Filmi izle' : 'Bugünün fotoğrafını çek'} icon={icon(photo ? 'play' : 'camera')}
                onClick={photo ? () => app.show('film') : app.takePhoto} />
            </div>
          </HStack>
        </VStack>
      </div>
    </div>
  );
}

function Photos({ view }) {
  const { album } = view, groups = new Map();
  album.photos.forEach((p) => {
    const key = p.date ? yearOf(p.date) : 'Tarihsiz';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(p);
  });
  return (
    <Page title={app.nameOf(album)} onBack={() => app.show('cal')}
      action={<IconButton label="Fotoğraf ekle" icon={icon('plus')} onClick={app.addPhotos} />}
      footer={<Button width="100%" label="Takvimi düzenle" size="lg" onClick={() => app.startForm(album)} />}>
      <VStack gap={6}>
        {[...groups].map(([year, list]) => (
          <VStack key={year} gap={2}>
            <HStack justify="between" vAlign="end">
              <Heading level={3} type="display-2" color="accent">{year}</Heading>
              <Text type="supporting">{list[0].date ? list[0].label.main : `${list.length} fotoğraf`}</Text>
            </HStack>
            <Grid columns={3} gap={2}>
              {list.map((p) => (
                <ClickableCard key={p.id} label={p.date ? longDate(p.date) : p.label.main} padding={1} elevation="low" onClick={() => app.openSheet('photo', { photo: p })}>
                  <AspectRatio ratio={1} fit="cover"><img alt="" src={p.url || ''} /></AspectRatio>
                </ClickableCard>
              ))}
            </Grid>
          </VStack>
        ))}
      </VStack>
    </Page>
  );
}

function Form({ view }) {
  const { editing } = view;
  const [name, setName] = useState(editing?.name || '');
  const [start, setStart] = useState(editing?.start || '');
  const [kind, setKind] = useState(editing?.kind || 'age');
  const [picked, setPicked] = useState([]);
  const [progress, setProgress] = useState(null);
  const [asking, setAsking] = useState(false);
  const saved = useRef(false), latest = useRef(picked);
  latest.current = picked;
  // Takvim oluşturmadan çıkılırsa seçilen kopyalar telefonda kalmasın.
  useEffect(() => () => { if (!saved.current) app.discard(latest.current); }, []);

  const age = kind === 'age', undated = picked.filter((p) => !p.date).length;
  const choose = async () => {
    setProgress({ done: 0, total: 0 });
    const photos = await app.pickPhotos((done, total) => setProgress({ done, total }));
    setProgress(null);
    if (photos) { app.discard(picked); setPicked(photos); }
  };
  const submit = () => {
    saved.current = true;
    document.activeElement?.blur();
    app.saveCalendar({ name, start, kind, photos: picked });
  };
  return (
    <Page title={editing ? 'Takvimi düzenle' : 'Yeni takvim'} onBack={app.back}
      footer={<>
        <Button width="100%" variant="primary" size="lg" label={editing ? 'Kaydet' : 'Takvimi oluştur'} isDisabled={!editing && picked.length < app.MIN_PHOTOS} onClick={submit} />
        {editing && <Button width="100%" variant="ghost" label="Takvimi sil" onClick={() => setAsking(true)} />}
      </>}>
      <VStack gap={5}>
        <TextInput label="Başlık" size="lg" value={name} onChange={(v) => setName(v.slice(0, 18))} placeholder="Ada, Pati, bahçemiz" autoComplete="off" />
        <VStack gap={2}>
          <Text type="label">Fotoğrafların altında ne yazsın?</Text>
          <SegmentedControl label="Fotoğrafların altında ne yazsın" layout="fill" size="lg" value={kind} onChange={setKind}>
            <SegmentedControlItem value="age" label="3 yaşında" />
            <SegmentedControlItem value="elapsed" label="3 yıl sonra" />
          </SegmentedControl>
        </VStack>
        <DateInput label={age ? 'Doğum tarihi' : 'Başlangıç tarihi'} size="lg" isOptional max={today()} value={start || undefined} onChange={(v) => setStart(v || '')}
          description={age ? 'Fotoğrafların altında yaş yazar.' : 'Geçen süre yazar. Boşsa ilk fotoğraftan sayar.'} />
        {!editing && (
          <VStack gap={2}>
            <ClickableCard label="Fotoğrafları seç" onClick={choose} isDisabled={!!progress} variant="muted" padding={5}>
              <VStack gap={2} hAlign="center">
                {picked.length > 0 ? (
                  <Grid columns={6} gap={1} width="100%">
                    {picked.slice(0, 12).map((p) => <AspectRatio key={p.id} ratio={1} fit="cover"><img alt="" src={p.url || ''} /></AspectRatio>)}
                  </Grid>
                ) : icon('photos', 'lg')}
                <Text weight="semibold">{progress ? `Hazırlanıyor: ${progress.done} / ${progress.total}` : picked.length ? `${picked.length} fotoğraf seçildi` : 'Fotoğrafları seç'}</Text>
                <Text type="supporting" justify="center">
                  {!picked.length ? `En az ${app.MIN_PHOTOS} fotoğraf. Çekim tarihine göre dizilir.`
                    : picked.length < app.MIN_PHOTOS ? `Film için en az ${app.MIN_PHOTOS} fotoğraf gerekiyor.`
                      : undated ? `${undated} fotoğrafta tarih yok, sona eklendi.` : 'Hepsi çekim tarihine göre dizildi.'}
                </Text>
              </VStack>
            </ClickableCard>
            <Text type="supporting" justify="center">Fotoğrafların telefonunda kalır, hiçbir yere gönderilmez.</Text>
          </VStack>
        )}
      </VStack>
      {editing && <AlertDialog isOpen={asking} onOpenChange={setAsking} title="Takvimi sil" cancelLabel="Vazgeç" actionLabel="Sil"
        description={`"${app.nameOf(editing)}" ve içindeki kopyalar silinir, geri alınamaz. Galerindeki fotoğraflar durur.`} onAction={() => { setAsking(false); app.deleteCalendar(); }} />}
    </Page>
  );
}

function Align({ view }) {
  const { shot, reference } = view, canvas = useRef(null), at = useRef({ x: 0, y: 0 }), drag = useRef(null);
  const [zoom, setZoom] = useState(1);
  const [ghost, setGhost] = useState(35);
  const place = (k) => {
    const w = 528, h = 560, s = Math.max(w / shot.width, h / shot.height) * zoom, a = shot.width * s, b = shot.height * s;
    const p = at.current;
    p.x = Math.min((a - w) / 2, Math.max(-(a - w) / 2, p.x)); p.y = Math.min((b - h) / 2, Math.max(-(b - h) / 2, p.y));
    k.drawImage(shot, (w - a) / 2 + p.x, (h - b) / 2 + p.y, a, b);
  };
  const draw = () => {
    const k = canvas.current.getContext('2d'), s = Math.max(528 / reference.width, 560 / reference.height), a = 528 / s, b = 560 / s;
    k.globalAlpha = 1; place(k);
    k.globalAlpha = ghost / 100; k.drawImage(reference, (reference.width - a) / 2, (reference.height - b) / 2, a, b, 0, 0, 528, 560);
    k.globalAlpha = 1;
  };
  useEffect(draw, [shot, zoom, ghost]);
  const keep = () => {
    const c = document.createElement('canvas');
    c.width = 528 * 2.2; c.height = 560 * 2.2;
    const k = c.getContext('2d'); k.scale(2.2, 2.2); k.imageSmoothingQuality = 'high'; place(k);
    app.keepShot(c);
  };
  return (
    <Page title="Aynı yer, aynı poz" backIcon="close" onBack={() => app.show('cal')}
      footer={<HStack gap={2}>
        <Button label="Yeniden çek" size="lg" onClick={app.takePhoto} />
        <div className="grow"><Button width="100%" variant="primary" size="lg" label="Takvime ekle" onClick={keep} /></div>
      </HStack>}>
      <VStack gap={4}>
        <canvas className="finder" ref={canvas} width="528" height="560"
          onPointerDown={(e) => { drag.current = { x: e.clientX, y: e.clientY, sx: at.current.x, sy: at.current.y }; e.currentTarget.setPointerCapture(e.pointerId); }}
          onPointerMove={(e) => {
            if (!drag.current) return;
            const k = 528 / e.currentTarget.clientWidth;
            at.current = { x: drag.current.sx + (e.clientX - drag.current.x) * k, y: drag.current.sy + (e.clientY - drag.current.y) * k };
            draw();
          }}
          onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }} />
        <Text type="supporting" justify="center">Fotoğrafı sürükleyerek eskisinin üstüne oturt.</Text>
        <Slider label="Yakınlaştır" value={zoom} min={1} max={3} step={0.01} onChange={setZoom} valueDisplay="none" />
        <Slider label="Eski fotoğrafın izi" value={ghost} min={0} max={80} onChange={setGhost} valueDisplay="none" />
      </VStack>
    </Page>
  );
}

const clock = (s) => `${Math.floor(s / 60)}.${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** Üç bölümlü ilerleme çubuğu; kare kare güncellendiği için React dışından boyanır. */
function Timeline() {
  const bars = useRef(null), input = useRef(null), now = useRef(null);
  useEffect(() => app.onFilmFrame((time, film) => {
    let start = 0;
    [...bars.current.querySelectorAll('i')].forEach((bar, i) => {
      const len = film.parts[i];
      bar.hidden = !len; bar.style.flex = len;
      bar.style.setProperty('--p', `${Math.min(1, Math.max(0, (time - start) / (len || 1))) * 100}%`);
      start += len;
    });
    input.current.value = (time / film.duration) * 1000;
    now.current.textContent = clock(Math.max(0, film.duration - time));
  }), []);
  return (
    <>
      <div className="seg" ref={bars}><i /><i /><i /><i /><input ref={input} type="range" min="0" max="1000" step="any" defaultValue="0" aria-label="Filmde konum" onChange={(e) => app.seekShare(e.target.value / 1000)} /></div>
      <span className="clock" ref={now} />
    </>
  );
}

function FilmScreen({ view }) {
  const { playing, ended } = view, [quiet, setQuiet] = useState(false);
  useEffect(() => {
    setQuiet(false);
    if (!playing) return;
    const t = setTimeout(() => setQuiet(true), 2000);
    return () => clearTimeout(t);
  }, [playing]);
  return (
    <div className={`screen over film ${quiet ? 'quiet' : ''}`}>
      <HStack justify="between" className="topbar">
        <IconButton label="Filmi kapat" elevation="med" icon={icon('close')} onClick={() => app.show('cal')} />
        <IconButton label="Hız ayarları" elevation="med" icon={icon('tune')} onClick={() => app.openSheet('speed')} />
      </HStack>
      <div className="player" hidden={ended}>
        <Theme theme={minikti} mode="light">
          <HStack gap={3} vAlign="center">
            <IconButton label={playing ? 'Duraklat' : 'Oynat'} variant="ghost" icon={icon(playing ? 'pause' : 'play')} onClick={app.togglePlay} />
            <Timeline />
          </HStack>
        </Theme>
      </div>
      {ended && (
        <HStack gap={2} className="done">
          <Button label="Baştan izle" size="lg" elevation="med" onClick={() => app.seek(0)} />
          <div className="grow"><Button width="100%" variant="primary" size="lg" elevation="med" label="Kaydet, paylaş" icon={icon('download')} onClick={() => app.show('share')} /></div>
        </HStack>
      )}
    </div>
  );
}

function Share({ view }) {
  const poster = useRef(null);
  useEffect(() => app.drawPoster(poster.current), []);
  return (
    <Page title="Filmi paylaş" onBack={app.back}>
      <VStack gap={5} hAlign="center">
        <canvas className="poster" ref={poster} width="420" height="700" />
        <List hasDividers density="spacious">
          <ListItem label="Videoyu kaydet" description={view.plus ? 'Logosuz, 1080p' : 'Köşesinde küçük Minikti logosuyla'} startContent={icon('download')} onClick={app.saveVideo} />
          <ListItem label="Gönder" description="Mesajla ya da sosyal medyada" startContent={icon('send')} onClick={app.shareVideo} />
          {!view.plus && <ListItem label="Logosuz ve daha net kaydet" description={`Minikti Plus, tek seferlik ${view.price}`} startContent={icon('star')} endContent={icon('next', 'sm')} onClick={() => app.show('plus')} />}
        </List>
      </VStack>
    </Page>
  );
}

function Plus({ view }) {
  return (
    <div className="screen over">
      <div className="topbar"><IconButton label="Kapat" elevation="med" icon={icon('close')} onClick={() => app.show('cal')} /></div>
      <Panel>
        <Heading level={2} type="display-2" color="accent">Minikti Plus</Heading>
        <List hasDividers>
          <ListItem label="Sınırsız takvim" startContent={icon('check')} />
          <ListItem label="Logosuz, yüksek çözünürlüklü video" startContent={icon('check')} />
          <ListItem label="Müzik ve kapak renkleri" startContent={icon('check')} endContent={<Text type="supporting">Yakında</Text>} />
        </List>
        <VStack gap={2} className="safe-bottom">
          <Button width="100%" variant="primary" size="lg" isDisabled={view.plus} label={view.plus ? 'Plus açık' : `${view.price} ile aç`} clickAction={app.buyPlus} />
          <Text type="supporting" justify="center">{view.plus ? 'Teşekkürler!' : 'Bir kez ödenir, abonelik değildir.'}</Text>
        </VStack>
      </Panel>
    </div>
  );
}

function Sheets({ view }) {
  const { sheet, album, photo } = view;
  const onOpenChange = (open) => { if (!open) app.closeSheet(); };
  const [asking, setAsking] = useState(false);
  return (
    <>
      <BottomSheet isOpen={sheet === 'menu'} onOpenChange={onOpenChange} label="Takvimlerim" height="hug" padding={4}>
        <VStack gap={3} className="safe-bottom">
          <List header={<Heading level={2}>Takvimlerim</Heading>} hasDividers density="spacious">
            {view.calendars.map((c) => <ListItem key={c.id} label={app.nameOf(c)} description={`${c.photos.length} fotoğraf`} isSelected={c === album} endContent={c === album ? icon('check') : null} onClick={() => app.openCalendar(c)} />)}
            <ListItem label="Yeni takvim" startContent={icon('plus')} endContent={icon('next', 'sm')} onClick={app.newCalendar} />
            <ListItem label="Minikti Plus" description={view.plus ? 'Açık' : `Tek seferlik ${view.price}`} startContent={icon('star')} endContent={icon('next', 'sm')} onClick={() => app.show('plus')} />
            {window.__demo && <ListItem label="Örnek fotoğraflar" description="CC BY 2.0, Flickr" startContent={icon('photos')} endContent={icon('next', 'sm')} onClick={() => app.openSheet('credits')} />}
          </List>
        </VStack>
      </BottomSheet>
      {window.__demo && (
        <BottomSheet isOpen={sheet === 'credits'} onOpenChange={onOpenChange} label="Örnek fotoğraflar" height="tall" padding={4}>
          <VStack gap={3} className="safe-bottom">
            <Heading level={2}>Örnek fotoğraflar</Heading>
            <Text type="supporting">Pati bir örnektir. Fotoğraflarda farklı köpekler var, hepsi CC BY 2.0 lisanslı (creativecommons.org/licenses/by/2.0). Boyutları küçültüldü, ekranda kırpılarak gösteriliyor.</Text>
            <List hasDividers>{window.__demo.map((s) => <ListItem key={s[3]} label={decode(s[2] || 'Adsız')} description={`${decode(s[1])}, Flickr`} href={s[3]} target="_blank" />)}</List>
          </VStack>
        </BottomSheet>
      )}
      <BottomSheet isOpen={sheet === 'speed'} onOpenChange={onOpenChange} label="Filmin hızı" height="hug" padding={5}>
        {sheet === 'speed' && <Speed view={view} />}
      </BottomSheet>
      <BottomSheet isOpen={sheet === 'photo'} onOpenChange={onOpenChange} label="Fotoğraf" height="hug" padding={5}>
        {photo && (
          <VStack gap={4} className="safe-bottom">
            <img className="preview" alt="" src={photo.url || ''} />
            <DateInput label="Çekim tarihi" size="lg" max={today()} min="1900-01-01" value={photo.date || undefined} onChange={(v) => app.setPhotoDate(photo, v)} />
            <HStack gap={2}>
              <div className="grow"><Button width="100%" size="lg" label="Çıkar" onClick={() => {
                if (album.photos.length <= app.MIN_PHOTOS) return app.warnMinimum();
                setAsking(true);
              }} /></div>
              <div className="grow"><Button width="100%" size="lg" label="Takvimde aç" onClick={() => app.showInCalendar(photo)} /></div>
            </HStack>
            <Button width="100%" size="lg" variant="primary" label="Bitti" onClick={app.closeSheet} />
          </VStack>
        )}
      </BottomSheet>
      <AlertDialog isOpen={asking} onOpenChange={setAsking} title="Fotoğrafı çıkar" description="Fotoğraf takvimden çıkar. Galerindeki aslı durur." cancelLabel="Vazgeç" actionLabel="Çıkar"
        onAction={() => { setAsking(false); app.removePhoto(photo); }} />
    </>
  );
}

function Speed({ view }) {
  const { slow, fast, skipFast } = view.filmSettings;
  return (
    <VStack gap={5} className="safe-bottom">
      <Heading level={2}>Filmin hızı</Heading>
      <Slider label="Yavaş bölümde bir fotoğraf" value={slow} min={1} max={4} step={0.25} valueDisplay="text" formatValue={(v) => `${v.toLocaleString('tr')} sn`} onChange={(v) => app.setFilm({ slow: v })} />
      <Slider label="Hızlı bölüm" value={fast} min={2.5} max={12} step={0.5} isDisabled={skipFast} valueDisplay="text" formatValue={(v) => `${v.toLocaleString('tr')} sn`} onChange={(v) => app.setFilm({ fast: v })} />
      <Switch label="Hızlı sayfa çevirmeyi atla" labelPosition="start" labelSpacing="spread" width="100%" value={skipFast} onChange={(v) => app.setFilm({ skipFast: v })} />
      <Button width="100%" variant="primary" size="lg" label="Bitti" onClick={() => { app.closeSheet(); app.togglePlay(); }} />
    </VStack>
  );
}

function Exporting({ view }) {
  return (
    <Dialog isOpen onOpenChange={(open) => { if (!open) app.cancelExport(); }} purpose="required" width={320}>
      <VStack gap={4} padding={5} hAlign="center">
        <Heading level={2} type="display-2">Filmin hazırlanıyor</Heading>
        <div className="wide"><ProgressBar label="Film hazırlanıyor" isLabelHidden hasValueLabel value={view.exporting.progress} /></div>
        <Text type="supporting">Bitene kadar uygulamayı açık tut.</Text>
        <Button label="Vazgeç" onClick={app.cancelExport} />
      </VStack>
    </Dialog>
  );
}
