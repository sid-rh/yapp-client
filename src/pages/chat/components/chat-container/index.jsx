import ChatHeader from "./components/chat-header"
import MessageBar from "./components/message-bar"
import MessageContainer from "./components/message-container"
import IncomingCallModal from "@/components/video-call/IncomingCallModal"
import VideoCallModal from "@/components/video-call/VideoCallModal"


const ChatContainer = () => {
  return (
    <div className="fixed top-0 h-[100vh] w-[100vw] bg-[#1c1d25] flex flex-col md:static md:flex-1">
        <ChatHeader/>
        <MessageContainer/>
        <MessageBar/>
        
        {/* Video Call Modals - positioned with high z-index to overlay everything */}
        <IncomingCallModal />
        <VideoCallModal />
    </div>
  )
}

export default ChatContainer