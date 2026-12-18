"use client";

import React, { useEffect, useRef, useState } from "react";
import { Mic, MicOff, Video, VideoOff, PhoneOff } from "lucide-react";
import { Button } from "@/components/ui/button";

const RemoteVideo = React.memo(function RemoteVideo({ peerId, stream }) {
  const ref = useRef(null);

  useEffect(() => {
    if (ref.current) {
      ref.current.srcObject = stream;
    }
  }, [stream]);

  return (
    <div className="relative bg-gray-800 rounded-lg overflow-hidden aspect-video">
      <video
        ref={ref}
        autoPlay
        playsInline
        className="w-full h-full object-cover"
      />
      <div className="absolute bottom-2 left-2 text-xs text-white bg-black/60 px-2 py-1 rounded">
        Peer {peerId.substring(0, 5)}
      </div>
    </div>
  );
});

export default function VideoChat({ roomId, socket, userId, setShowVideo }) {
  const [peers, setPeers] = useState([]);
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(false);
  const [mediaError, setMediaError] = useState("");

  const localVideoRef = useRef(null);
  const localStreamRef = useRef(null);
  const peerConnections = useRef({});

  useEffect(() => {
    if (!socket || !roomId || !userId) return;

    let cancelled = false;

    const createPeerConnection = (peerId) => {
      if (peerConnections.current[peerId]) {
        return peerConnections.current[peerId];
      }

      const pc = new RTCPeerConnection({
        iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
      });

      const stream = localStreamRef.current;
      if (stream) {
        stream.getTracks().forEach((track) => {
          pc.addTrack(track, stream);
        });
      }

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          socket.emit("ice-candidate", {
            target: peerId,
            from: userId,
            candidate: event.candidate,
          });
        }
      };

      pc.ontrack = (event) => {
        const remoteStream = event.streams[0];
        if (!remoteStream) return;
        setPeers((prev) => {
          if (prev.some((p) => p.peerId === peerId)) return prev;
          return [...prev, { peerId, stream: remoteStream }];
        });
      };

      peerConnections.current[peerId] = pc;
      return pc;
    };

    const handleUserJoined = async ({ peerId }) => {
      if (peerId === userId || !localStreamRef.current) return;
      const pc = createPeerConnection(peerId);

      try {
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        socket.emit("video-offer", {
          target: peerId,
          caller: userId,
          sdp: pc.localDescription,
        });
      } catch (e) {
        console.error("Offer error:", e);
      }
    };

    const handleVideoOffer = async ({ caller, sdp }) => {
      if (!localStreamRef.current) return;
      const pc = createPeerConnection(caller);
      try {
        await pc.setRemoteDescription(new RTCSessionDescription(sdp));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        socket.emit("video-answer", {
          target: caller,
          caller: userId,
          sdp: pc.localDescription,
        });
      } catch (e) {
        console.error("Answer error:", e);
      }
    };

    const handleVideoAnswer = async ({ caller, sdp }) => {
      const pc = peerConnections.current[caller];
      if (!pc) return;
      try {
        await pc.setRemoteDescription(new RTCSessionDescription(sdp));
      } catch (e) {
        console.error("Set remote description error:", e);
      }
    };

    const handleIceCandidate = ({ from, candidate }) => {
      const pc = peerConnections.current[from];
      if (pc && candidate) {
        pc.addIceCandidate(new RTCIceCandidate(candidate)).catch((e) => {
          console.error("Add ICE candidate error:", e);
        });
      }
    };

    const handleUserLeft = ({ peerId }) => {
      if (peerConnections.current[peerId]) {
        peerConnections.current[peerId].close();
        delete peerConnections.current[peerId];
      }
      setPeers((prev) => prev.filter((p) => p.peerId !== peerId));
    };

    socket.on("user-joined-video", handleUserJoined);
    socket.on("video-offer", handleVideoOffer);
    socket.on("video-answer", handleVideoAnswer);
    socket.on("ice-candidate", handleIceCandidate);
    socket.on("user-left-video", handleUserLeft);

    const initLocalStream = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: true,
        });

        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        localStreamRef.current = stream;
        if (localVideoRef.current) {
          localVideoRef.current.srcObject = stream;
        }
        socket.emit("join-video", { roomId, userId });
      } catch (err) {
        setMediaError(err.message || "Camera/microphone permission denied.");
      }
    };

    initLocalStream();

    return () => {
      cancelled = true;
      socket.off("user-joined-video", handleUserJoined);
      socket.off("video-offer", handleVideoOffer);
      socket.off("video-answer", handleVideoAnswer);
      socket.off("ice-candidate", handleIceCandidate);
      socket.off("user-left-video", handleUserLeft);

      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((t) => t.stop());
        localStreamRef.current = null;
      }

      Object.values(peerConnections.current).forEach((pc) => pc.close());
      peerConnections.current = {};

      socket.emit("leave-video", { roomId, userId });
    };
  }, [roomId, socket, userId]);

  const toggleMute = () => {
    const stream = localStreamRef.current;
    if (!stream) return;
    stream.getAudioTracks().forEach((t) => {
      t.enabled = !t.enabled;
    });
    setIsMuted((prev) => !prev);
  };

  const toggleVideo = () => {
    const stream = localStreamRef.current;
    if (!stream) return;
    stream.getVideoTracks().forEach((t) => {
      t.enabled = !t.enabled;
    });
    setIsVideoOff((prev) => !prev);
  };

  const leaveCall = () => {
    setShowVideo(false);
  };

  return (
    <div className="flex flex-col">
      {mediaError && (
        <div className="p-3 text-xs text-red-300 bg-red-900/40 border-b border-red-800">
          {mediaError}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 max-h-80 overflow-y-auto">
        <div className="relative bg-gray-800 rounded-lg overflow-hidden aspect-video">
          <video
            ref={localVideoRef}
            autoPlay
            muted
            playsInline
            className={`w-full h-full object-cover ${isVideoOff ? "hidden" : ""}`}
          />
          {isVideoOff && (
            <div className="absolute inset-0 flex items-center justify-center bg-gray-700">
              <div className="w-16 h-16 rounded-full bg-gray-600 flex items-center justify-center">
                <span className="text-base text-white">You</span>
              </div>
            </div>
          )}
          <div className="absolute bottom-2 left-2 text-xs text-white bg-black/60 px-2 py-1 rounded">
            You
          </div>
        </div>

        {peers.map(({ peerId, stream }) => (
          <RemoteVideo key={peerId} peerId={peerId} stream={stream} />
        ))}
      </div>

      <div className="p-3 flex justify-center gap-3 bg-gray-900 border-t border-gray-800">
        <Button onClick={toggleMute} variant="outline" size="icon" title="Toggle Microphone">
          {isMuted ? <MicOff /> : <Mic />}
        </Button>
        <Button onClick={toggleVideo} variant="outline" size="icon" title="Toggle Camera">
          {isVideoOff ? <VideoOff /> : <Video />}
        </Button>
        <Button onClick={leaveCall} variant="destructive" size="icon" title="Leave Call">
          <PhoneOff />
        </Button>
      </div>
    </div>
  );
}
