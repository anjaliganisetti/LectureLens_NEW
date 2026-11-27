import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  FileAudio,
  Mic,
  Square,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import DashboardLayout from '../layouts/DashboardLayout';
import { uploadLectureWithProgress } from '../services/api';

const SUBJECTS = [
  'Computer Science',
  'Mathematics',
  'Physics',
  'Biology',
  'Chemistry',
  'Economics',
  'History',
  'Psychology',
  'Engineering',
  'General Studies',
];

const ACCEPTED_EXTENSIONS = '.mp3,.wav,.m4a,.ogg,.flac,.aac,.mp4,.mov,.mkv,.avi,.webm';

function formatBytes(bytes) {
  if (!bytes) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
}

export default function UploadLecturePage() {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const recordedChunksRef = useRef([]);
  const timerRef = useRef(null);

  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('Computer Science');
  const [description, setDescription] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [dragActive, setDragActive] = useState(false);

  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);

  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [error, setError] = useState('');

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
    };
  }, []);

  const handleFileChosen = (file) => {
    if (!file) return;
    setError('');
    setSelectedFile(file);
    if (!title.trim()) {
      const cleanName = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ');
      setTitle(cleanName);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) handleFileChosen(file);
  };

  const startRecording = async () => {
    setError('');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setError('Microphone recording is not supported in this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      recordedChunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          recordedChunksRef.current.push(e.data);
        }
      };

      recorder.onstop = () => {
        const blob = new Blob(recordedChunksRef.current, { type: 'audio/webm' });
        const timestamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
        const file = new File([blob], `lecture_recording_${timestamp}.webm`, {
          type: 'audio/webm',
        });
        handleFileChosen(file);
        stream.getTracks().forEach((track) => track.stop());
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
      setRecordingSeconds(0);
      timerRef.current = setInterval(() => {
        setRecordingSeconds((s) => s + 1);
      }, 1000);
    } catch {
      setError('Microphone access was denied. Please allow microphone permission or upload a file.');
    }
  };

  const stopRecording = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  };

  const formatTimer = (sec) => {
    const mins = Math.floor(sec / 60)
      .toString()
      .padStart(2, '0');
    const rem = (sec % 60).toString().padStart(2, '0');
    return `${mins}:${rem}`;
  };

  const handleUploadAndProcess = async (e) => {
    e.preventDefault();
    setError('');

    if (!selectedFile) {
      setError('Please select a lecture audio/video file or record with your microphone.');
      return;
    }
    if (!title.trim()) {
      setError('Please enter a lecture title.');
      return;
    }

    const formData = new FormData();
    formData.append('file', selectedFile);
    formData.append('title', title.trim());
    formData.append('subject', subject);
    formData.append('description', description.trim());

    setUploading(true);
    setUploadProgress(0);
    try {
      const res = await uploadLectureWithProgress(formData, (pct) => {
        setUploadProgress(pct);
      });
      navigate(`/processing/${res.lecture.id}`, { state: { autoStart: true } });
    } catch (err) {
      setError(err.message || 'Upload failed.');
      setUploading(false);
    }
  };

  const fileExtension = selectedFile?.name?.includes('.')
    ? selectedFile.name.split('.').pop().toUpperCase()
    : 'AUDIO';

  return (
    <DashboardLayout
      title="Upload Lecture"
      subtitle="Upload an audio/video recording or record live using your microphone."
    >
      <div className="mx-auto max-w-3xl">
        <form
          onSubmit={handleUploadAndProcess}
          className="rounded-2xl border border-slate-200/80 bg-white p-6 sm:p-8 shadow-sm space-y-6"
        >
          {error && (
            <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
              <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Drag-and-drop Upload Zone */}
          <div>
            <label className="block text-sm font-semibold text-[#172033] mb-2">
              Lecture Recording File
            </label>
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={handleDrop}
              className={`rounded-2xl border-2 border-dashed p-6 sm:p-8 text-center transition-colors ${
                dragActive
                  ? 'border-[#5145CD] bg-[#5145CD]/5'
                  : 'border-slate-300 bg-[#F8F9FC] hover:border-[#5145CD]/60'
              }`}
            >
              <UploadCloud className="mx-auto h-10 w-10 text-[#5145CD]" />
              <p className="mt-3 text-sm font-semibold text-[#172033]">
                Drag and drop your lecture recording here
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Supports MP3, WAV, M4A, OGG, MP4, MOV, MKV, and WEBM up to 500 MB
              </p>

              <div className="mt-5 flex flex-col sm:flex-row items-center justify-center gap-3">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept={ACCEPTED_EXTENSIONS}
                  onChange={(e) => handleFileChosen(e.target.files?.[0])}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploading || isRecording}
                  className="w-full sm:w-auto rounded-xl bg-white border border-slate-200 px-4 py-2.5 text-sm font-semibold text-[#172033] shadow-xs hover:bg-slate-50"
                >
                  Browse Files
                </button>

                {!isRecording ? (
                  <button
                    type="button"
                    onClick={startRecording}
                    disabled={uploading}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl border border-[#2563EB]/30 bg-[#2563EB]/10 px-4 py-2.5 text-sm font-semibold text-[#2563EB] hover:bg-[#2563EB]/15"
                  >
                    <Mic className="h-4 w-4" />
                    <span>Record with Microphone</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={stopRecording}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-700"
                  >
                    <Square className="h-3.5 w-3.5 fill-current" />
                    <span>Stop Recording ({formatTimer(recordingSeconds)})</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Selected File Preview */}
          {selectedFile && (
            <div className="flex items-center justify-between gap-4 rounded-xl border border-[#5145CD]/25 bg-[#5145CD]/5 p-4">
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#5145CD] text-white">
                  <FileAudio className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[#172033]">
                    {selectedFile.name}
                  </p>
                  <p className="text-xs text-slate-600 tabular-nums">
                    {fileExtension} &middot; {formatBytes(selectedFile.size)}
                  </p>
                </div>
              </div>
              {!uploading && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedFile(null);
                    if (fileInputRef.current) fileInputRef.current.value = '';
                  }}
                  aria-label="Remove selected file"
                  className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-100"
                >
                  <Trash2 className="h-4 w-4" />
                  <span className="hidden sm:inline">Remove</span>
                </button>
              )}
            </div>
          )}

          {/* Lecture Details */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-semibold text-[#172033] mb-1.5">
                Lecture Title
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Week 4 — Dynamic Programming"
                className="w-full rounded-xl border border-slate-200 bg-[#F8F9FC] px-3.5 py-2.5 text-sm text-[#172033] focus:border-[#5145CD] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-[#172033] mb-1.5">
                Subject
              </label>
              <select
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#F8F9FC] px-3.5 py-2.5 text-sm text-[#172033] focus:border-[#5145CD] focus:bg-white focus:outline-none"
              >
                {SUBJECTS.map((subj) => (
                  <option key={subj} value={subj}>
                    {subj}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-[#172033] mb-1.5">
              Optional Description
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Add professor name, chapter topics, or exam focus notes…"
              className="w-full rounded-xl border border-slate-200 bg-[#F8F9FC] px-3.5 py-2.5 text-sm text-[#172033] focus:border-[#5145CD] focus:bg-white focus:outline-none"
            />
          </div>

          {/* Upload Progress Bar */}
          {uploading && (
            <div className="space-y-2 rounded-xl border border-slate-200 bg-[#F8F9FC] p-4">
              <div className="flex items-center justify-between text-xs font-semibold text-[#172033]">
                <span>Uploading lecture to Flask server…</span>
                <span className="tabular-nums">{uploadProgress}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full rounded-full bg-[#5145CD] transition-all duration-150"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:justify-end gap-3 pt-2">
            <button
              type="submit"
              disabled={uploading || isRecording}
              className="w-full sm:w-auto rounded-xl bg-[#5145CD] px-6 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#4338CA] disabled:opacity-60"
            >
              {uploading ? 'Uploading…' : 'Start AI Processing'}
            </button>
          </div>
        </form>
      </div>
    </DashboardLayout>
  );
}
