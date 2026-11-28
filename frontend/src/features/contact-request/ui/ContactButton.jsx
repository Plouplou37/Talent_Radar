import { EnvelopeIcon, LockClosedIcon } from '@heroicons/react/24/outline';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { Link } from 'react-router-dom';
import { Avatar } from '@/entities/player';
import { recruiterApi, useRecruiter } from '@/entities/recruiter';
import { errorMessage } from '@/shared/api';
import { Badge, Button, Modal } from '@/shared/ui';
import { contactStatus } from '../lib/status';

const MAX_LENGTH = 1000;

// The message proposed: who writes, and why.
const introduction = (player, account) => {
  const greeting = player?.first_name ? `Hello ${player.first_name},` : 'Hello,';
  const sport = player?.sport_name ? player.sport_name.toLowerCase() : 'your sport';
  const organisation = account?.organisation || 'my organisation';
  const signature = [account?.name, account?.organisation].filter(Boolean).join('\n');
  return [
    greeting,
    `I follow ${sport} for ${organisation}, and your recent matches caught my attention. I would like to talk with you and your club about your plans for next season.`,
    `Best regards,\n${signature}`,
  ].join('\n\n');
};

/**
 * The recruiter's way to a player: a request the player accepts or declines.
 * Part of Scout Pro: on the free plan it opens the upgrade dialog instead.
 * @param {Object} props
 * @param {Object} props.player - The player view of the profile
 * @param {Object} props.contact - The request already sent to this player, if any
 * @param {Function} props.onChange - Called once a request is sent
 */
export const ContactButton = ({ player, contact, onChange }) => {
  const { account, isPro, openUpgrade } = useRecruiter();
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);

  if (contact) {
    const status = contactStatus(contact.status);
    return (
      <Link to="/contacts" title="Open your contact requests" className="inline-flex">
        <Badge variant={status.variant} size="lg" icon={EnvelopeIcon}>
          Contact request: {status.label}
        </Badge>
      </Link>
    );
  }

  const start = () => {
    if (!isPro) {
      openUpgrade();
      return;
    }
    setMessage(introduction(player, account));
    setOpen(true);
  };

  const close = () => {
    if (!sending) setOpen(false);
  };

  const send = async () => {
    setSending(true);
    try {
      await recruiterApi.requestContact(player.id, message.trim());
      toast.success('Contact request sent');
      setOpen(false);
      onChange?.();
    } catch (error) {
      if (error?.response?.status === 402) {
        // The package is not paid (any more): the way to it.
        setOpen(false);
        openUpgrade();
      } else {
        toast.error(errorMessage(error, 'The request could not be sent.'));
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      {isPro ? (
        <Button icon={EnvelopeIcon} onClick={start}>
          Request contact
        </Button>
      ) : (
        <Button icon={LockClosedIcon} onClick={start} title="Part of Scout Pro">
          Request contact
          <span className="rounded bg-content-inverse/15 px-1.5 py-0.5 text-[10px] leading-none font-semibold tracking-wide uppercase">
            Scout Pro
          </span>
        </Button>
      )}

      <Modal
        open={open}
        onClose={close}
        title="Request contact"
        footer={
          <>
            <Button variant="ghost" disabled={sending} onClick={close}>
              Cancel
            </Button>
            <Button loading={sending} disabled={!message.trim()} onClick={send}>
              Send request
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="flex items-center gap-3 rounded-lg border border-border bg-surface-bg px-4 py-3">
            <Avatar player={player} size="md" />
            <div className="min-w-0">
              <p className="eyebrow">To</p>
              <p className="truncate text-sm font-semibold text-content">{player?.full_name}</p>
              <p className="truncate text-xs text-content-muted">
                {[player?.position_label, player?.club?.name].filter(Boolean).join(' · ')}
              </p>
            </div>
          </div>

          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-content">Your message</span>
            <textarea
              className="form-input w-full resize-y leading-relaxed"
              rows={9}
              maxLength={MAX_LENGTH}
              value={message}
              onChange={event => setMessage(event.target.value)}
            />
          </label>

          <p className="text-xs text-content-muted">
            The player sees your name and organisation, and decides. Contact details are shared only
            if they accept.
          </p>
        </div>
      </Modal>
    </>
  );
};
