import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getTokens, getValidAccessToken, isSpotifyConfigured, disconnectSpotify } from "../lib/spotifyAuth";
import { getCurrentlyPlaying } from "../lib/spotifyApi";

const POLL_MS = 8000;

// "Now playing" with a spinning vinyl, only when something is playing. Spotify is connected
// once from Empire-Focus (same tokens), so here there is nothing to log into.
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
    return <Link to="/clients/focus" className="spotify-conectar">Conecta Spotify en Focus para ver qué suena</Link>;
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
