import { Check, Copy, Mail } from 'lucide-react';
import { useState } from 'react';

interface DraftProps {
  kind: 'enquiry' | 'quote' | 'application';
  recipient: string;
  topic: string;
  details: { fullName: string; email: string; phone: string; message: string };
}

export function EmailDraft({kind, recipient, topic, details}: DraftProps) {
  const [feedback, setFeedback] = useState<{ text: string; copied: boolean }>();
  const application = kind === 'application';
  const quote = kind === 'quote';
  const title = topic.replace(/[\r\n]+/g, ' ').trim();
  const subject = application ? 'Application for ' + title :
    (quote ? 'Quotation request' : 'Electrical service enquiry') + (title ? ' - ' + title : '');
  const context = application ? '' : quote
    ? 'Please provide a quotation for ' + (title || 'the following work') + '.'
    : 'I have a question about ' + (title || 'your electrical services') + '.';
  const message = details.message.trim().replace(/\r?\n/g, '\r\n');
  const contact = [
    details.fullName.trim() && 'Name: ' + details.fullName.trim(),
    details.email.trim() && 'Email: ' + details.email.trim(),
    details.phone.trim() && 'Phone: ' + details.phone.trim(),
  ].filter(Boolean).join('\r\n');
  const body = [
    context && 'Hello,\r\n\r\n' + context,
    message || (quote ? 'Site location: \r\nEquipment and voltage rating: \r\nPreferred dates: ' : ''),
    contact,
  ].filter(Boolean).join('\r\n\r\n');
  const href = 'mailto:' + recipient + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
  const text = 'To: ' + recipient + '\nSubject: ' + subject + '\n\n' + body;
  const result = feedback?.text === text ? feedback : undefined;

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setFeedback({text, copied:true});
    } catch {
      setFeedback({text, copied:false});
    }
  }

  return <div className="draft-actions">
    <p>{application && 'Attach your CV before sending. '}Review and send in your email app, or copy the draft into webmail.</p>
    <div>
      <a className="action action-orange" href={href}>
        <Mail size={18} aria-hidden="true"/>{application ? 'Apply by email' : 'Open email draft'}
      </a>
      <button type="button" className="action copy-draft" onClick={copy}>
        {result?.copied ? <Check size={17}/> : <Copy size={17}/>} Copy draft
      </button>
    </div>
    <p role="status">{result?.copied ? 'Draft copied. Paste it into your email app to send.' :
      result ? 'Select and copy the draft below.' : <>Send to <a href={'mailto:' + recipient}>{recipient}</a></>}</p>
    {result && !result.copied && <textarea aria-label="Email draft" readOnly rows={6}
      value={text} onFocus={event => event.target.select()} />}
  </div>;
}
