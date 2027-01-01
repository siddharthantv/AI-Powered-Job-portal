import { useEffect, useRef, useState } from "react";

export default function Proctor({ children }) {
  const [stream, setStream] = useState(null);
  const switches = useRef(0);
  const video = useRef();
  useEffect(() => {
    if (!stream) return;
    video.current.srcObject = stream;
    const count = () => document.hidden && switches.current++;
    document.addEventListener("visibilitychange", count);
    return () => { document.removeEventListener("visibilitychange", count); stream.getTracks().forEach((t) => t.stop()); };
  }, [stream]);
  const begin = () => navigator.mediaDevices.getUserMedia({ video: true, audio: true })
    .then(setStream, () => alert("Camera and microphone are required."));
  if (!stream) return <><p>Proctored: camera on, tab switches recorded, paste blocked.</p><button onClick={begin}>Enable camera and begin</button></>;
  return <div onPaste={(e) => e.preventDefault()}><video ref={video} autoPlay muted playsInline width="200" />{children(stream, switches)}</div>;
}
