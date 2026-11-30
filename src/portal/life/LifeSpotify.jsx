import { useEffect, useState } from "react";
import { getTokens, getValidAccessToken, isSpotifyConfigured, disconnectSpotify, startSpotifyLogin } from "../lib/spotifyAuth";
import { getCurrentlyPlaying } from "../lib/spotifyApi";

const POLL_MS = 8000;

// "Now playing" with a spinning vinyl, only when something is playing. It shares the Spotify
// connection with Empire-Focus (same tokens); connecting from here comes back to Empire_Life.
const LifeSpotify = () => {
  const [conectado, setConectado] = useState(() => Boolean(getTokens()));
  const [pista, setPista] = useState(null);

  useEffect(() => {
    if (!conectado) return undefined;
    let vivo = true;
    const consulta = async () => {
      if (document.hidden) return;
      const token = await getValidAccessToken();
      if (!vivo) return;
      if (!token) return setConectado(false);
      const r = await getCurrentlyPlaying(token);
      if (!vivo) return;
      if (r.unauthorized) {
        disconnectSpotify();
        return setConectado(false);
      }
      setPista(r.playing ? r : null);
    };
    consulta();
    const id = setInterval(consulta, POLL_MS);
    return () => {
      vivo = false;
      clearInterval(id);
    };
  }, [conectado]);

  if (!isSpotifyConfigured()) return null;
  if (!conectado) {
    return (
      <button className="spotify-conectar" onClick={() => startSpotifyLogin("/clients/life")}>
        Conectar Spotify para ver qué suena
      </button>
    );
  }
  if (!pista) return null;

  return (
    <div className="spotify" title={`${pista.trackName} · ${pista.artistName}`}>
      <div className="vinilo" style={{ animationPlayState: pista.isPlaying ? "running" : "paused" }}>
        <div className="vinilo-caratula">{pista.albumArt && <img src={pista.albumArt} alt="" />}</div>
        <div className="vinilo-centro" />
      </div>
      <div className="spotify-texto">
        <b>{pista.trackName}</b>
        <small>{pista.artistName}</small>
      </div>
    </div>
  );
};

export default LifeSpotify;
