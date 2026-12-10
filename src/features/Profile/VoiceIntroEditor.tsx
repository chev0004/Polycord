'use client';

import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { MdDeleteOutline, MdMic, MdStop } from 'react-icons/md';
import { Button } from '@/components/Button';
import { FormGroup } from '@/components/Form';
import { discoveryCache } from '@/features/Discovery/discoveryCache';
import { clearClips } from '@/features/Discovery/voiceClips';
import { entitlementLimit } from '@/lib/entitlements';
import { VoiceIntroPlayer } from './VoiceIntroPlayer';

const DOWNLOAD_NAME = 'polycord-voice-intro';
const RECORDER_STOP_BUFFER_MS = 100;

export type PendingVoiceClip = {
  url: string;
  dataUrl: string;
  mimeType: string;
  seconds: number;
};

type VoiceIntroEditorProps = {
  premium: boolean;
  profileId?: string;
  voiceSeconds: number;
  saveOnPublish?: boolean;
  onChange: (seconds: number) => void;
  onPendingChange?: (clip: PendingVoiceClip | null) => void;
};

export class VoiceIntroSaveError extends Error {
  constructor(readonly status: number) {
    super('Voice intro save failed');
  }
}

export const saveVoiceIntroRequest = async (clip: PendingVoiceClip) => {
  const response = await fetch('/api/profile/voice', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mimeType: clip.mimeType, audio: clip.dataUrl }),
  });

  if (!response.ok) {
    throw new VoiceIntroSaveError(response.status);
  }

  clearClips();
  discoveryCache.expire();
  return (await response.json()) as { durationSeconds: number };
};

const blobToDataUrl = (blob: Blob): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

export const VoiceIntroEditor = ({
  premium,
  profileId,
  voiceSeconds,
  saveOnPublish = false,
  onChange,
  onPendingChange,
}: VoiceIntroEditorProps) => {
  const t = useTranslations('Profile');
  const locale = useLocale();
  const maxSeconds = entitlementLimit('profile.voiceIntroSeconds', premium);
  const [recording, setRecording] = useState(false);
  const [pending, setPending] = useState<PendingVoiceClip | null>(null);
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState<'mic' | 'save' | 'profile' | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const stopRecordingRef = useRef<() => void>(() => {});
  const stopTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (stopTimerRef.current) clearTimeout(stopTimerRef.current);
      for (const track of recorderRef.current?.stream.getTracks() ?? []) {
        track.stop();
      }
      if (pending) URL.revokeObjectURL(pending.url);
    },
    [pending],
  );

  useEffect(() => {
    onPendingChange?.(pending);
  }, [pending, onPendingChange]);

  const startRecording = async () => {
    setError(null);

    if (pending) {
      URL.revokeObjectURL(pending.url);
      setPending(null);
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
      });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      const startedAt = performance.now();
      let stoppedAt = startedAt;
      const stop = () => {
        stoppedAt = performance.now();
        recorder.stop();
      };

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };

      recorder.onstop = async () => {
        for (const track of stream.getTracks()) {
          track.stop();
        }
        const mimeType = recorder.mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: mimeType });
        const seconds = Math.min(
          maxSeconds,
          Math.max(1, Math.round((stoppedAt - startedAt) / 1000)),
        );

        try {
          const dataUrl = await blobToDataUrl(blob);
          setPending({
            url: URL.createObjectURL(blob),
            dataUrl,
            mimeType,
            seconds,
          });
        } catch {
          setError('save');
        }

        setRecording(false);
      };

      recorderRef.current = recorder;
      stopRecordingRef.current = stop;
      recorder.start();
      setRecording(true);
      stopTimerRef.current = setTimeout(
        () => {
          if (recorder.state === 'recording') stop();
        },
        maxSeconds * 1000 - RECORDER_STOP_BUFFER_MS,
      );
    } catch {
      setError('mic');
    }
  };

  const stopRecording = () => {
    if (stopTimerRef.current) clearTimeout(stopTimerRef.current);
    if (recorderRef.current?.state === 'recording') stopRecordingRef.current();
  };

  const toggleRecording = () => {
    if (busy) return;

    if (recording) {
      stopRecording();
    } else {
      void startRecording();
    }
  };

  const saveClip = async () => {
    if (!pending || busy) return;

    setBusy(true);
    setError(null);

    try {
      const saved = await saveVoiceIntroRequest(pending);
      onChange(saved.durationSeconds);
      setRevision((current) => current + 1);
      URL.revokeObjectURL(pending.url);
      setPending(null);
    } catch (error) {
      setError(
        error instanceof VoiceIntroSaveError && error.status === 409
          ? 'profile'
          : 'save',
      );
    } finally {
      setBusy(false);
    }
  };

  const discardClip = () => {
    if (!pending) return;
    URL.revokeObjectURL(pending.url);
    setPending(null);
  };

  const deleteClip = async () => {
    if (busy) return;

    setBusy(true);
    setError(null);

    try {
      const response = await fetch('/api/profile/voice', { method: 'DELETE' });

      if (!response.ok) {
        throw new Error('Voice intro delete failed');
      }

      clearClips();
      discoveryCache.expire();
      onChange(0);
    } catch {
      setError('save');
    } finally {
      setBusy(false);
    }
  };

  const description = recording
    ? t('voiceIntroRecordingDescription', { seconds: maxSeconds })
    : pending
      ? t(
          saveOnPublish
            ? 'voiceIntroPublishDescription'
            : 'voiceIntroPendingDescription',
          { seconds: pending.seconds },
        )
      : voiceSeconds > maxSeconds
        ? t('voiceIntroOverLimitDescription', {
            seconds: voiceSeconds,
            max: maxSeconds,
          })
        : voiceSeconds
          ? t('voiceIntroLiveDescription', { seconds: voiceSeconds })
          : t('voiceIntroEmptyDescription', { seconds: maxSeconds });

  return (
    <FormGroup>
      <div className="flex flex-col gap-3 rounded-xl bg-background-darker px-4 py-3.5">
        <div className="flex items-center gap-3.5">
          <button
            type="button"
            onClick={toggleRecording}
            disabled={busy}
            aria-label={
              recording ? t('voiceIntroStopLabel') : t('voiceIntroRecordLabel')
            }
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] focus:outline-none active:scale-[0.96] disabled:opacity-60 ${
              recording
                ? 'bg-[#f87171] text-white'
                : 'bg-primary text-on-primary hover:bg-primary-light focus-visible:bg-primary-light'
            }`}
          >
            {recording ? <MdStop size={22} /> : <MdMic size={22} />}
          </button>
          <div className="min-w-0 flex-1">
            <div className="font-medium text-[15px] text-foreground">
              {t('voiceIntroTitle')}
            </div>
            <p className="mt-0.5 text-[12px] text-subtle">{description}</p>
          </div>
          {voiceSeconds && !recording && !pending ? (
            <button
              type="button"
              onClick={deleteClip}
              disabled={busy}
              aria-label={t('voiceIntroDeleteLabel')}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-background-main hover:text-danger focus:outline-none focus-visible:bg-background-main focus-visible:text-danger disabled:opacity-60"
            >
              <MdDeleteOutline size={20} />
            </button>
          ) : null}
        </div>

        {profileId && voiceSeconds && !recording && !pending ? (
          <VoiceIntroPlayer
            src={`/api/voice/${profileId}?rev=${revision}`}
            seconds={voiceSeconds}
            filename={DOWNLOAD_NAME}
          />
        ) : null}

        {pending ? (
          <div className="flex flex-col gap-2.5">
            <VoiceIntroPlayer
              src={pending.url}
              seconds={pending.seconds}
              mimeType={pending.mimeType}
              filename={DOWNLOAD_NAME}
            />
            <div className="flex gap-2">
              {saveOnPublish ? null : (
                <Button
                  onClick={saveClip}
                  disabled={busy}
                  className="h-9 text-[13px]"
                >
                  {busy ? t('voiceIntroSaving') : t('voiceIntroSaveLabel')}
                </Button>
              )}
              <Button
                variant="outline"
                onClick={discardClip}
                disabled={busy}
                className="h-9 text-[13px]"
              >
                {t('voiceIntroDiscardLabel')}
              </Button>
            </div>
          </div>
        ) : null}

        {error ? (
          <p className="text-[12px] text-danger">
            {error === 'mic'
              ? t('voiceIntroMicError')
              : error === 'profile'
                ? t('voiceIntroNeedsProfile')
                : t('voiceIntroError')}
          </p>
        ) : null}
      </div>
      {saveOnPublish ? null : (
        <p className="text-[13px] text-muted leading-relaxed">
          {t('voiceIntroImmediate')}
        </p>
      )}
      {premium ? null : (
        <p className="text-[13px] text-muted leading-relaxed">
          {t.rich('voiceIntroUpsell', {
            seconds: entitlementLimit('profile.voiceIntroSeconds', true),
            strong: (chunks) => (
              <strong className="font-semibold text-foreground">
                {chunks}
              </strong>
            ),
            premiumLink: (chunks) => (
              <Link
                href={`/${locale}/settings#supporter`}
                className="font-semibold text-primary-light focus:outline-none focus-visible:text-primary-lighter"
              >
                {chunks}
              </Link>
            ),
          })}
        </p>
      )}
    </FormGroup>
  );
};
