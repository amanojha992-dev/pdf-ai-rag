"use client"; 
import FileUploadComponent from './components/file-upload';
import ChatComponent from './components/chat';
import { useUser } from "@clerk/nextjs";
import { useEffect } from 'react';

export default function Home() {
  const { user, isSignedIn } = useUser();

  useEffect(()=>{
    console.log("User info:", user);
    console.log("Is signed in:", isSignedIn);
  },[user, isSignedIn]);
  return (
    <div>
      <div className="min-h-screen w-screen flex">
        <div className="w-[30vw] min-h-screen p-4 flex justify-center items-center">
          <FileUploadComponent />
        </div>
        <div className="w-[70vw] min-h-screen border-l-2">
          <ChatComponent />
        </div>
      </div>
    </div>
  );
}
