import {apiCredentials,pcDemo,rehearsing} from '../data/staging';
import type {PreviewMail} from '../services/rehearsal';
import {useEffect, useRef, useState, type FormEvent, type ReactNode} from 'react';
import {ArrowUpRight, CheckCircle2, Mail} from 'lucide-react';
import {loadChallenge, online, siteKey, submit} from '../services/intake';

declare const __TEST_FORMS__: boolean;
type Props = {
  children: ReactNode;
  catalogId?: string;
  topic: string;
  requestQuote?: boolean;
  recipient: string;
  application?: boolean;
  draftUrl: string;
};

export function SubmissionForm({children,catalogId,topic,recipient,requestQuote=false,application=false,draftUrl}:Props) {
  const [mails,showMails]=useState<PreviewMail[]>([]);
  const [busy,setBusy] = useState(false);
  const [receipt,setReceipt] = useState('');
  const [error,setError] = useState('');
  const [token,setToken] = useState(rehearsing?'test':'');
  const [cycle,reset] = useState(0);
  const [unavailable,setUnavailable] = useState(false);
  const [choice,setKind] = useState<'enquiry' | 'quote'>();
  const kind = application ? 'application' : choice ?? (topic || requestQuote ? 'quote' : 'enquiry');
  const [details,setDetails] = useState({fullName:'',email:'',phone:'',message:''});
  const retry = useRef({data:'',id:''});
  const challenge = useRef<HTMLDivElement>(null);
  const success = useRef<HTMLDivElement>(null);
  const label = application ? 'application' : kind === 'quote' ? 'quotation request' : 'enquiry';

  useEffect(()=>{
    if (receipt) success.current?.focus();
    if (rehearsing || !online || receipt) return;
    let disposed = false;
    let remove: (()=>void) | undefined;
    loadChallenge().then(api=>{
      if (!challenge.current || disposed) return;
      const widget = api.render(challenge.current,{
        sitekey:siteKey, action:'submit',theme:'light',size:'compact',
        callback:(value:string)=>{if (!disposed) setToken(value);},
        'expired-callback':()=>setToken(''),
        'error-callback':()=>{setToken('');setUnavailable(true);return true;},
      });
      remove=()=>api.remove(widget);
    }).catch(()=>{if(!disposed) setUnavailable(true);});
    return ()=>{disposed=true;remove?.();};
  },[cycle,receipt]);

  function restart() {
    setToken(rehearsing?'test':'');showMails([]);setUnavailable(false);reset(c=>c+1);
  }
  async function send(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !online || !token) return;
    const {fullName,email,phone,message}=details;
    const data = {kind,fullName:fullName.trim(),email:email.trim(),phone:phone.trim(),message:message.trim(),
      catalogId,subject:catalogId ? undefined : topic || (kind==='quote'?'Custom quotation':'General enquiry'),consent:true};
    if (data.fullName.length<2 || data.message.length<5 ||
      (data.phone && !/^\d{7,15}$/.test(data.phone.replace(/\D/g,'')))) {
      setError('Enter your name, at least five characters of detail and a valid phone number if provided.');
      return;
    }
    const key = JSON.stringify(data);
    if (retry.current.data !== key) retry.current = {data:key,id:crypto.randomUUID()};
    setBusy(true);setError('');
    if(__TEST_FORMS__){
      try {
        const {rehearse}=await import('../services/rehearsal');
        const result=await rehearse({...data,requestId:retry.current.id,token},topic);
        if (pcDemo) {
          // No visitor fields leave the tab. Only server-recognized topics can enter the demo inbox.
          const saved = await fetch('/demo/receipt', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            credentials: apiCredentials, redirect: 'error', signal: AbortSignal.timeout(10000),
            body: JSON.stringify({ kind, catalogId, reference: result.reference, topic }),
          });
          if (!saved.ok) throw new Error('Demo inbox unavailable');
        }
        showMails(result.messages);
        setReceipt(result.reference);
        retry.current={data:'',id:''};
      } catch {
        setError('Unable to preview this request. Check the details and retry.');
      } finally { setBusy(false); }
      return;
    }
    const result = await submit({...data,requestId:retry.current.id,token});
    setBusy(false);
    if (result.reference) {
      setReceipt(result.reference);
      setDetails({fullName:'',email:'',phone:'',message:''});
      retry.current={data:'',id:''};
      setToken('');
    } else {
      setError(result.error || 'Please try again.');
      restart();
    }
  }

  if (receipt) return <div className="ie-receipt" role="status" tabIndex={-1} ref={success}>
    <CheckCircle2 aria-hidden="true" size={32}/>
    {rehearsing?<><h4>Test {label} complete</h4><p>No email was sent. {pcDemo ? 'Find the reference in the demo inbox under Sample Visitor.' : 'This test is not saved to the staff inbox.'}</p>
      {mails.map((mail,i)=><details key={i} open={i===0}><summary>{i===0?'Visitor email preview':'Staff email preview'}</summary>
        <p>{mail.subject}</p><p style={{whiteSpace:'pre-wrap'}}>{mail.text}</p></details>)}</>:<>
    <h4>We received your {label}</h4>
    <p>Keep this reference for any follow-up.</p>
    </>}<strong>{receipt}</strong>
    {application && !rehearsing && <p><a href={'mailto:'+recipient+'?subject='+encodeURIComponent('CV for '+receipt)}>Email your CV to {recipient}</a> with this reference in the subject line.</p>}
    <button type="button" onClick={()=>{setReceipt('');restart();}}>Start another {label}</button>
  </div>;

  const draft = new URL(draftUrl);
  const lines = [details.fullName,details.email,details.phone,details.message].filter(Boolean);
  if (lines.length) draft.searchParams.set('body', [draft.searchParams.get('body'),...lines].filter(Boolean).join('\n'));
  function field(key:keyof typeof details) {
    return {value:details[key],onChange:(event:FormEvent<HTMLInputElement|HTMLTextAreaElement>)=>{
      setDetails({...details,[key]:event.currentTarget.value});
    }};
  }
  return <form className="ie-intake" onSubmit={send} aria-busy={busy}>
    <fieldset disabled={busy}>
      {!application && online && <div className="ie-kind" role="group" aria-label="Request type">
        {(['enquiry','quote'] as const).map(k=><button key={k} type="button" aria-pressed={kind===k} onClick={()=>setKind(k)}>
          {k==='quote'?'Request a quote':'General enquiry'}
        </button>)}
      </div>}
      {rehearsing&&<div className="staging-help"><p>Use sample details only. Preview both emails without contacting anyone.</p>
        <button type="button" onClick={()=>setDetails({fullName:'Sample Visitor',email:'sample@example.org',phone:'',message:'Sample submission for testing only.'})}>Fill sample details</button></div>}
      <div>{children}</div>
      <label>Full name<input type="text" autoComplete="name" minLength={2} maxLength={120} required={online} {...field('fullName')}/></label>
      <div className="ie-pair">
        <label>Email address<input type="email" autoComplete="email" maxLength={254} required={online} {...field('email')}/></label>
        <label>Phone (optional)<input type="tel" autoComplete="tel" maxLength={32} pattern="[+]?[0-9 \(\)\-]+" {...field('phone')}/></label>
      </div>
      <label>{application?'Relevant experience':'Project details'}
        <textarea rows={4} minLength={5} maxLength={online?4000:900} required={online} {...field('message')}
          placeholder={application?'Tell us about your qualifications and recent work.':'Include the site location, equipment ratings and preferred dates.'}/>
      </label>
      {online ? <>
        {application && !rehearsing && <p>After submitting, email your CV with the application reference.</p>}
        <label className="ie-consent"><input type="checkbox" required/>
          <span>I agree to the use of my details to process this {label}. <a href="/privacy-policy" target="_blank" rel="noopener">Privacy policy</a></span>
        </label>
        <div ref={challenge}/>
        {unavailable && <p role="alert">Verification unavailable. <button type="button" onClick={restart}>Try again</button></p>}
        {error && <p className="ie-error" role="alert">{error}</p>}
        <button className="action action-orange" type="submit" disabled={!token||busy}>
          {busy?'Submitting…':application?'Submit application':kind==='quote'?'Send quote request':'Send enquiry'}<ArrowUpRight size={18}/>
        </button>
        {!rehearsing&&<p>Prefer email? <a href={'mailto:'+recipient}>{recipient}</a></p>}
      </> : <>
        <p>{application?'Attach your CV in your email app. ':''}Review and send the draft in your email app. Opening it doesn’t submit your {label}.</p>
        <a className="action action-orange" href={draft.protocol + draft.pathname + draft.search.replaceAll('+','%20')}>
          <Mail size={18} aria-hidden="true"/>{application?'Apply by email':'Open email draft'}
        </a>
        <p>Or write directly to <a href={'mailto:'+recipient}>{recipient}</a>.</p>
      </>}
    </fieldset>
  </form>;
}
