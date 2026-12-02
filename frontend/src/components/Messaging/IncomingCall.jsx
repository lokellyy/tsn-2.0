import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Phone, PhoneOff, Video } from 'lucide-react';
import { useDispatch } from 'react-redux';
import { clearCall } from '../../store/slices/messagingSlice.js';
import { emit } from '../../services/socket.js';
import CallWindow from './CallWindow.jsx';

export default function IncomingCall({ callData }) {
  const dispatch = useDispatch();
  const [accepted, setAccepted] = useState(false);

  const handleAccept = () => setAccepted(true);

  const handleDecline = () => {
    emit('call:declined', { to: callData.callerId, conversationId: callData.conversationId });
    dispatch(clearCall());
  };

  if (accepted) {
    return (
      <CallWindow
        callType={callData.callType || 'voice'}
        remoteUser={{ _id: callData.callerId, displayName: callData.callerName, avatar: callData.callerAvatar }}
        conversationId={callData.conversationId}
        isIncoming={true}
        onClose={() => dispatch(clearCall())}
      />
    );
  }

  return (
    <motion.div
      initial={{ y: -100, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      className="fixed top-4 left-1/2 -translate-x-1/2 w-80 bg-gray-900 text-white rounded-3xl shadow-2xl z-50 overflow-hidden"
    >
      <div className="p-5 text-center">
        <div className="w-16 h-16 rounded-full overflow-hidden mx-auto mb-3 border-2 border-primary-400 bg-gray-700">
          {callData.callerAvatar && <img src={callData.callerAvatar} className="w-full h-full object-cover" alt="" />}
        </div>
        <p className="font-bold text-lg">{callData.callerName}</p>
        <p className="text-sm text-gray-400 animate-pulse">
          Incoming {callData.callType === 'video' ? '📹 video' : '📞 voice'} call...
        </p>
        <div className="flex justify-center gap-8 mt-5">
          <button onClick={handleDecline} className="w-14 h-14 bg-red-500 rounded-full flex items-center justify-center shadow-lg hover:bg-red-600">
            <PhoneOff className="w-6 h-6" />
          </button>
          <button onClick={handleAccept} className="w-14 h-14 bg-green-500 rounded-full flex items-center justify-center shadow-lg hover:bg-green-600 animate-pulse">
            {callData.callType === 'video' ? <Video className="w-6 h-6" /> : <Phone className="w-6 h-6" />}
          </button>
        </div>
      </div>
    </motion.div>
  );
}
