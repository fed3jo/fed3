'use client';
import { useCatalog } from './CatalogContext';
import Image from 'next/image';

const logos: Record<string, string> = {
  Signal: 'signal.svg', Brave: 'brave.svg', 'Proton Mail': 'proton-mail.svg',
  Nextcloud: 'nextcloud.svg', ONLYOFFICE: 'onlyoffice.webp', WhatsApp: 'whatsapp.svg',
  'Google Chrome': 'chrome.svg', Gmail: 'gmail.svg', 'Google Drive': 'drive.svg', 'Google Docs': 'docs.svg',
  DuckDuckGo: 'duckduckgo.svg', 'Google Search': 'google-search.svg',
  'Organic Maps': 'organic-maps.svg', 'Google Maps': 'google-maps.svg',
  'Ente Photos': 'ente-photos.svg', 'Google Photos': 'google-photos.svg',
  Bitwarden: 'bitwarden.svg', 'Google Password Manager': 'google-passwords.svg',
  'Ente Auth': 'ente-auth.svg', 'Google Authenticator': 'google-authenticator.svg',
  LocalSend: 'localsend.png', AirDrop: 'airdrop.svg',
  'Jitsi Meet': 'jitsi-meet.svg', Zoom: 'zoom.svg',
  LibreOffice: 'libreoffice.svg', 'Microsoft Office': 'microsoft-office.svg',
  'Zen Browser': 'zen-browser.svg', 'Microsoft Edge': 'microsoft-edge.svg',
  Lumo: 'lumo.svg', ChatGPT: 'chatgpt.svg',
  Syncthing: 'syncthing.svg', Dropbox: 'dropbox.svg',
  GridCraft: 'gridcraft.png', 'Google Sheets': 'google-sheets.svg',
  Thunderbird: 'thunderbird.svg', 'Microsoft Outlook': 'microsoft-outlook.svg',
  Joplin: 'joplin.svg', Notion: 'notion.svg',
  PhotoCraft: 'photocraft.png', 'Adobe Photoshop': 'adobe-photoshop.svg',
  VectorCraft: 'vectorcraft.png', 'Adobe Illustrator': 'adobe-illustrator.svg',
  FilmCraft: 'filmcraft.png', 'Adobe Premiere Pro': 'adobe-premiere-pro.svg',
  VSCodium: 'vscodium.svg', 'Visual Studio Code': 'vscode.svg',
};

export function AppLogo({ name, size = 40 }: { name: string; size?: number }) {
  const {logos:custom}=useCatalog();
  const src=custom[name] ?? (logos[name] ? '/app-logos/'+logos[name] : null);
  if(!src)return <span aria-hidden="true" style={{width:size,height:size,display:'inline-grid',placeItems:'center',borderRadius:Math.round(size/4),background:'#062759',color:'white',fontSize:size/2}}>{name.slice(0,1)}</span>;
  return <Image src={src} width={size} height={size} alt="" unoptimized style={{ objectFit: 'contain', flexShrink: 0 }} />;
}
