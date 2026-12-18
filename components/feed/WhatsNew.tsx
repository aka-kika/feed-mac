'use client';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import Modal from './Modal';
import { notes, version } from '@/lib/whats-new';

export default function WhatsNew({ onClose }: { onClose: () => void }) {
  return <Modal title={`What’s new in Feed ${version}`} className="whats-new" onClose={onClose}>
    <div className="markdown whats-new-notes"><ReactMarkdown remarkPlugins={[remarkGfm]} components={{ a: ({ node: _node, ...props }) => <a {...props} target="_blank" rel="noopener noreferrer"/> }}>{notes}</ReactMarkdown></div>
    <div className="whats-new-actions"><button type="button" className="primary-button" autoFocus onClick={onClose}>Continue</button></div>
  </Modal>;
}
