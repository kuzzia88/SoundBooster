import { render } from 'preact'
import { useState, useEffect } from 'preact/hooks'
import SquigglyText from "./components/SquigglyText";
import './poppup.css'

const parse = (text) => (text ?? "").split("\n")
  .map((d) => d.trim().replace(/^https?:\/\//, "").split("/")[0].replace(/^www\./, ""))
  .filter(Boolean);
const entryFor = (text, host) => host ? parse(text).filter((d) => host === d || host.endsWith("." + d))
  .sort((a, b) => b.length - a.length)[0] : undefined;

function keyFor(mode, tabId, host, white) {
  if (mode === "all") return "db:all";
  if (mode === "current") return tabId != null ? "db:tab:" + tabId : null;
  const e = entryFor(white, host);
  return e ? "db:site:" + e : null;
}
const rememberKey = (mode, host) =>
  mode === "all" ? "remember:all" : mode === "current" && host ? "remember:" + host : null;

function readMode(s, mode, tabId, host) {
  const r = s[rememberKey(mode, host)];
  const v = s[keyFor(mode, tabId, host, s.white)] ?? (mode === "current" ? r : undefined) ?? 0;
  return { value: v, remember: r !== undefined && r !== false };
}

function Popup() {
  const [mode, setMode] = useState("all");
  const [value, setValue] = useState(0);
  const [tabId, setTabId] = useState(null);
  const [host, setHost] = useState(null);
  const [remember, setRemember] = useState(false);
  const [lists, setLists] = useState({ white: "", black: "" });
  const [active, setActive] = useState(true);
  const key = keyFor(mode, tabId, host, lists.white);
  const blocked = !!entryFor(lists.black, host);

  useEffect(() => {
    (async () => {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      const id = tab?.url?.startsWith("http") ? tab.id : null;
      const s = await chrome.storage.local.get(null);
      const m = s.mode ?? "all";
      const h = id != null ? new URL(tab.url).hostname : null;
      setTabId(id);
      setHost(h);
      setLists({ white: s.white ?? "", black: s.black ?? "" });
      setActive(s.active !== false);
      const r = readMode(s, m, id, h);
      setValue(r.value);
      setRemember(r.remember);
      setMode(m);
    })();
  }, []);

  const handleSlider = (e) => {
    const v = Number(e.currentTarget.value);
    setValue(v);
    if (key) chrome.storage.local.set({ [key]: v });
    if (remember && mode === "current" && host) chrome.storage.local.set({ ["remember:" + host]: v });
  };

  const handleActive = (e) => {
    const on = e.currentTarget.checked;
    setActive(on);
    chrome.storage.local.set({ active: on });
  };

  const handleRemember = (e) => {
    const on = e.currentTarget.checked;
    const k = rememberKey(mode, host);
    setRemember(on);
    if (!k) return;
    if (mode === "all") chrome.storage.local.set({ [k]: on });
    else if (on) chrome.storage.local.set({ [k]: value });
    else chrome.storage.local.remove(k);
  };

  const changeMode = async (next) => {
    setMode(next);
    chrome.storage.local.set({ mode: next });
    const r = readMode(await chrome.storage.local.get(null), next, tabId, host);
    setValue(r.value);
    setRemember(r.remember);
  };

  const saveList = async (name, text) => {
    setLists((l) => ({ ...l, [name]: text }));
    await chrome.storage.local.set({ [name]: text });
    if (name === "white") setValue(readMode(await chrome.storage.local.get(null), mode, tabId, host).value);
  };

  const handleList = (name) => (e) => saveList(name, e.currentTarget.value);

  const addCurrent = (name) => {
    const domain = host?.replace(/^www\./, "");
    if (!domain || parse(lists[name]).includes(domain)) return;
    const text = lists[name].trim();
    saveList(name, (text ? text + "\n" : "") + domain);
  };

  return (
  <>
    <div className="switch">
      {["all", "current", "site"].map((item) => (
        <button
          key={item}
          className={`option ${mode === item ? "active" : ""}`}
          onClick={() => changeMode(item)}
        >
          {item}
        </button>
      ))}
    </div>
    <div className='wrapper'>
      {mode == 'site' && (
        <div className='sites-container'>
          <div className='sites-container-inner'>
            <span>Black list</span>
            <div className='lists blacklist'>
              <textarea placeholder={"example.com"} value={lists.black} onInput={handleList("black")} className='list' name="" id="" rows="100"></textarea>
            </div>
            <button className='option' disabled={!host} onClick={() => addCurrent("black")}>+ current</button>
          </div>
          

          <canvas className='thin-line'/>

          <div className='sites-container-inner'>
            <span>White list</span>
            <div className='lists whitelist'>
              <textarea placeholder={"example.com"} value={lists.white} onInput={handleList("white")} className='list' name="" id="" rows="100"></textarea>
            </div>
            <button className='option' disabled={!host} onClick={() => addCurrent("white")}>+ current</button>
          </div>

          <p className='warning'>One line - One domain</p>
          {host && !key && !blocked && <p className='warning'>Add this site to White list to change its volume</p>}
        </div>
      )}
      <input type="range" min={-64} max={64} value={value} disabled={!key || blocked || !active} onInput={handleSlider} className='slider'/> 
      {blocked && <p className='warning'>This site is in Black list</p>}
      <span className='counter'>{value > 0 ? `+${value}` : value} dB</span>
      <div className='slider-options'>
        {mode != 'site' && (
          <label className="checkbox">
            <input type="checkbox" id="remember" checked={remember} disabled={!rememberKey(mode, host)} onChange={handleRemember} />
            <span className="checkmark"></span>
            Remember
          </label>
        )}
        <label className="checkbox">
          <input type="checkbox" id="active" checked={active} onChange={handleActive} />
          <span className="checkmark"></span>
          Active
        </label>
      </div>
    </div>
    <SquigglyText href={'https://ckachatb.dev'} className='promo' scale={[3, 4]} stepDuration={150}>
      by CKACHATb
    </SquigglyText>
  </>
  )
}

render(<Popup />, document.getElementById('root'))
