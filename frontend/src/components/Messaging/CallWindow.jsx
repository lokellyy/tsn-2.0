import React, { useEffect, useRef, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Phone, PhoneOff, Video, VideoOff, Mic, MicOff, Maximize2, Minimize2, X } from 'lucide-react';
import { getSocket, emit } from '../../services/socket.js';
import { toast } from 'react-toastify';

/**
 * Full WebRTC video/voice call window.
 * Props:
 *  - callType: 'video' | 'voice'
 *  - remoteUser: { _id, displayName, avatar }
 *  - conversationId: string
 *  - isIncoming: boolean
 *  - onClose: () => void
 */
export default function CallWindow({ callType, remoteUser, conversationId, isIncoming, onClose }) {
  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const peerConnectionRef = useRef(null);
  const localStreamRef = useRef(null);
  const [callState, setCallState] = useState(isIncoming ? 'ringing' : 'connecting'); // connecting | ringing | active | ended
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(callType === 'voice');
  const [isMinimized, setIsMinimized] = useState(false);
  const [callDuration, setCallDuration] = useState(0);
  const durationRef = useRef(null);

  const ICE_SERVERS = {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
    ],
  };

  const startTimer = () => {
    durationRef.current = setInterval(() => {
      setCallDuration((d) => d + 1);
    }, 1000);
  };

  const stopTimer = () => {
    if (durationRef.current) clearInterval(durationRef.current);
  };

  const formatDuration = (s) => {
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${m}:${sec.toString().padStart(2, '0')}`;
  };

  const getLocalStream = async () => {
    try {
      const constraints = {
        audio: true,
        video: callType === 'video' ? { width: 1280, height: 720, facingMode: 'user' } : false,
      };
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      localStreamRef.current = stream;
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
      }
      return stream;
    } catch (err) {
      toast.error('Could not access camera/microphone');
      throw err;
    }
  };

  const createPeerConnection = useCallback(() => {
    const pc = new RTCPeerConnection(ICE_SERVERS);
    peerConnectionRef.current = pc;

    // Add local tracks
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => {
        pc.addTrack(track, localStreamRef.current);
      });
    }

    // Handle remote stream
    pc.ontrack = (event) => {
      if (remoteVideoRef.current && event.streams[0]) {
        remoteVideoRef.current.srcObject = event.streams[0];
      }
    };

    // ICE candidates
    pc.onicecandidate = (event) => {
      if (event.candidate) {
        emit('call:ice-candidate', {
          to: remoteUser._id,
          conversationId,
          candidate: event.candidate,
        });
      }
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'connected') {
        setCallState('active');
        startTimer();
      } else if (['disconnected', 'failed', 'closed'].includes(pc.connectionState)) {
        handleCallEnd();
      }
    };

    return pc;
  }, [remoteUser._id, conversationId]);

  const initiateCall = async () => {
    try {
      const stream = await getLocalStream();
      const pc = createPeerConnection();

      const offer = await pc.createOffer({ offerToReceiveAudio: true, offerToReceiveVideo: callType === 'video' });
      await pc.setLocalDescription(offer);

      emit('call:initiate', {
        to: remoteUser._id,
        conversationId,
        callType,
        offer,
      });
    } catch (err) {
      console.error('Error initiating call:', err);
      handleCallEnd();
    }
  };

  const acceptCall = async (offer) => {
    try {
      const stream = await getLocalStream();
      const pc = createPeerConnection();

      await pc.setRemoteDescription(new RTCSessionDescription(offer));
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);

      emit('call:accept', {
        to: remoteUser._id,
        conversationId,
        answer,
      });
      setCallState('active');
      startTimer();
    } catch (err) {
      console.error('Error accepting call:', err);
      handleCallEnd();
    }
  };

  const handleCallEnd = useCallback(() => {
    stopTimer();
    setCallState('ended');

    // Cleanup peer connection
    if (peerConnectionRef.current) {
      peerConnectionRef.current.close();
      peerConnectionRef.current = null;
    }

    // Stop local stream
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }

    emit('call:ended', { to: remoteUser._id, conversationId });
    setTimeout(onClose, 1500);
  }, [remoteUser._id, conversationId, onClose]);

  // Socket event listeners
  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    const onAnswer = async ({ answer }) => {
      try {
        if (peerConnectionRef.current) {
          await peerConnectionRef.current.setRemoteDescription(new RTCSessionDescription(answer));
        }
      } catch (err) {
        console.error('Error setting remote answer:', err);
      }
    };

    const onIceCandidate = async ({ candidate }) => {
      try {
        if (peerConnectionRef.current && candidate) {
          await peerConnectionRef.current.addIceCandidate(new RTCIceCandidate(candidate));
        }
      } catch (err) {
        console.error('Error adding ICE candidate:', err);
      }
    };

    const onCallDeclined = () => {
      toast.info(`${remoteUser.displayName} declined the call`);
      handleCallEnd();
    };

    const onCallEnded = () => {
      handleCallEnd();
    };

    socket.on('call:answer', onAnswer);
    socket.on('call:ice-candidate', onIceCandidate);
    socket.on('call:declined', onCallDeclined);
    socket.on('call:ended', onCallEnded);

    return () => {
      socket.off('call:answer', onAnswer);
      socket.off('call:ice-candidate', onIceCandidate);
      socket.off('call:declined', onCallDeclined);
      socket.off('call:ended', onCallEnded);
    };
  }, [remoteUser.displayName, handleCallEnd]);

  // Start/accept call on mount
  useEffect(() => {
    if (isIncoming) {
      // incoming call - wait for socket data with offer
      const socket = getSocket();
      const onOffer = ({ offer }) => acceptCall(offer);
      socket?.once('call:offer', onOffer);
      // Also auto-accept if offer is passed via props
      if (!isIncoming) initiateCall();
    } else {
      initiateCall();
    }

    return () => {
      stopTimer();
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((t) => t.stop());
      }
      if (peerConnectionRef.current) {
        peerConnectionRef.current.close();
      }
    };
  }, []);

  const toggleMute = () => {
    if (localStreamRef.current) {
      const audioTracks = localStreamRef.current.getAudioTracks();
      audioTracks.forEach((t) => { t.enabled = !t.enabled; });
      setIsMuted((m) => !m);
    }
  };

  const toggleVideo = () => {
    if (localStreamRef.current) {
      const videoTracks = localStreamRef.current.getVideoTracks();
      videoTracks.forEach((t) => { t.enabled = !t.enabled; });
      setIsVideoOff((v) => !v);
    }
  };

  const declineCall = () => {
    emit('call:declined', { to: remoteUser._id, conversationId });
    handleCallEnd();
  };

  if (isMinimized) {
    return (
      <motion.div
        drag
        dragMomentum={false}
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="fixed bottom-24 right-4 z-50 w-48 rounded-2xl overflow-hidden shadow-2xl cursor-move"
      >
        {callType === 'video' && (
          <video ref={remoteVideoRef} autoPlay playsInline className="w-full h-28 object-cover bg-gray-900" />
        )}
        <div className="bg-gray-900 text-white px-3 py-2 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold truncate">{remoteUser.displayName}</p>
            <p className="text-[10px] text-green-400">{callState === 'active' ? formatDuration(callDuration) : callState}</p>
          </div>
          <div className="flex gap-1">
            <button onClick={() => setIsMinimized(false)} className="w-7 h-7 rounded-full bg-white/20 flex items-center justify-center">
              <Maximize2 className="w-3 h-3" />
            </button>
            <button onClick={handleCallEnd} className="w-7 h-7 rounded-full bg-red-500 flex items-center justify-center">
              <PhoneOff className="w-3 h-3" />
            </button>
          </div>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9 }}
      className="fixed inset-0 z-50 bg-gray-950 flex flex-col"
    >
      {/* Remote video / avatar */}
      <div className="flex-1 relative flex items-center justify-center">
        {callType === 'video' ? (
          <video
            ref={remoteVideoRef}
            autoPlay
            playsInline
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="flex flex-col items-center gap-4">
            <div className="w-32 h-32 rounded-full overflow-hidden border-4 border-white/20 bg-gray-800">
              {remoteUser.avatar ? (
                <img src={remoteUser.avatar} alt="" className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-5xl font-black text-gray-600">
                  {remoteUser.displayName?.[0]}
                </div>
              )}
            </div>
            <p className="text-white text-2xl font-bold">{remoteUser.displayName}</p>
          </div>
        )}

        {/* Status */}
        <div className="absolute top-8 left-0 right-0 text-center">
          {callState === 'connecting' && <p className="text-white/60 text-sm animate-pulse">Calling...</p>}
          {callState === 'ringing' && <p className="text-white/60 text-sm animate-pulse">Incoming {callType} call...</p>}
          {callState === 'active' && (
            <p className="text-green-400 text-sm font-semibold">{formatDuration(callDuration)}</p>
          )}
          {callState === 'ended' && <p className="text-white/60 text-sm">Call ended</p>}
        </div>

        {/* Local video (pip) */}
        {callType === 'video' && (
          <div className="absolute bottom-4 right-4 w-32 h-48 rounded-2xl overflow-hidden border-2 border-white/20 shadow-xl bg-gray-900">
            <video ref={localVideoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
            {isVideoOff && (
              <div className="absolute inset-0 bg-gray-900 flex items-center justify-center">
                <VideoOff className="w-6 h-6 text-gray-500" />
              </div>
            )}
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="p-8 bg-gradient-to-t from-black/80 to-transparent">
        {callState === 'ringing' ? (
          /* Incoming call actions */
          <div className="flex justify-center gap-12">
            <div className="flex flex-col items-center gap-2">
              <button
                onClick={declineCall}
                className="w-16 h-16 rounded-full bg-red-500 flex items-center justify-center shadow-lg"
              >
                <PhoneOff className="w-7 h-7 text-white" />
              </button>
              <span className="text-white/60 text-xs">Decline</span>
            </div>
            <div className="flex flex-col items-center gap-2">
              <button
                onClick={() => acceptCall()}
                className="w-16 h-16 rounded-full bg-green-500 flex items-center justify-center shadow-lg animate-bounce"
              >
                <Phone className="w-7 h-7 text-white" />
              </button>
              <span className="text-white/60 text-xs">Accept</span>
            </div>
          </div>
        ) : (
          /* Active call controls */
          <div className="flex justify-center gap-6">
            <div className="flex flex-col items-center gap-2">
              <button
                onClick={toggleMute}
                className={`w-14 h-14 rounded-full flex items-center justify-center ${isMuted ? 'bg-red-500' : 'bg-white/20'}`}
              >
                {isMuted ? <MicOff className="w-6 h-6 text-white" /> : <Mic className="w-6 h-6 text-white" />}
              </button>
              <span className="text-white/50 text-xs">{isMuted ? 'Unmute' : 'Mute'}</span>
            </div>

            {callType === 'video' && (
              <div className="flex flex-col items-center gap-2">
                <button
                  onClick={toggleVideo}
                  className={`w-14 h-14 rounded-full flex items-center justify-center ${isVideoOff ? 'bg-red-500' : 'bg-white/20'}`}
                >
                  {isVideoOff ? <VideoOff className="w-6 h-6 text-white" /> : <Video className="w-6 h-6 text-white" />}
                </button>
                <span className="text-white/50 text-xs">{isVideoOff ? 'Start Video' : 'Stop Video'}</span>
              </div>
            )}

            <div className="flex flex-col items-center gap-2">
              <button
                onClick={() => setIsMinimized(true)}
                className="w-14 h-14 rounded-full bg-white/20 flex items-center justify-center"
              >
                <Minimize2 className="w-6 h-6 text-white" />
              </button>
              <span className="text-white/50 text-xs">Minimize</span>
            </div>

            <div className="flex flex-col items-center gap-2">
              <button
                onClick={handleCallEnd}
                className="w-14 h-14 rounded-full bg-red-500 flex items-center justify-center shadow-lg"
              >
                <PhoneOff className="w-7 h-7 text-white" />
              </button>
              <span className="text-white/50 text-xs">End</span>
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
}
