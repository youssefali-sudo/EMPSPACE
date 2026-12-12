import React, { useCallback, useEffect, useState } from "react";
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { supabase } from "../lib/supabase";

const palette = { bg:"#080D1B", panel:"#111A2D", panel2:"#17233A", line:"#24324C", text:"#F4F7FF", muted:"#91A0BA", blue:"#3987FF", cyan:"#19D4E8" };

type Person = { id:string; display_name:string; username:string; avatar_url?:string|null };
type Thread = { id:string; title:string; username:string; lastMessage:string; updatedAt:string; peerId:string };
type Message = { id:string; conversation_id:string; sender_id:string; body:string; created_at:string };

function UserAvatar({name,color=palette.blue}:{name:string;color?:string}) {
  return <View style={{width:50,height:50,borderRadius:25,backgroundColor:color,alignItems:"center",justifyContent:"center",borderWidth:1,borderColor:"#FFFFFF22"}}>
    <Text style={{color:"#fff",fontSize:19,fontWeight:"900"}}>{(name||"E").slice(0,1).toUpperCase()}</Text>
  </View>;
}

export function ChatScreen() {
  const [myId,setMyId]=useState("");
  const [threads,setThreads]=useState<Thread[]>([]);
  const [people,setPeople]=useState<Person[]>([]);
  const [selected,setSelected]=useState<Thread|null>(null);
  const [messages,setMessages]=useState<Message[]>([]);
  const [draft,setDraft]=useState("");
  const [search,setSearch]=useState("");
  const [searchOpen,setSearchOpen]=useState(false);
  const [busy,setBusy]=useState(false);
  const [loading,setLoading]=useState(true);

  const loadThreads=useCallback(async()=>{
    if(!supabase)return;
    const {data:{user}}=await supabase.auth.getUser();
    if(!user)return;
    setMyId(user.id);
    const {data:members,error:memberError}=await supabase.from("conversation_members").select("conversation_id").eq("user_id",user.id);
    if(memberError){setLoading(false);return;}
    const ids=(members||[]).map(x=>x.conversation_id);
    if(!ids.length){setThreads([]);setLoading(false);return;}
    const [{data:conversations},{data:allMembers},{data:recentMessages}]=await Promise.all([
      supabase.from("conversations").select("id,title,kind").in("id",ids).order("created_at",{ascending:false}),
      supabase.from("conversation_members").select("conversation_id,user_id").in("conversation_id",ids),
      supabase.from("messages").select("id,conversation_id,sender_id,body,created_at").in("conversation_id",ids).order("created_at",{ascending:false}).limit(100)
    ]);
    const peerIds=[...new Set((allMembers||[]).map(x=>x.user_id).filter(id=>id!==user.id))];
    const {data:profiles}=peerIds.length?await supabase.from("profiles").select("id,display_name,username").in("id",peerIds):{data:[]};
    const profileMap=new Map((profiles||[]).map(p=>[p.id,p]));
    const latest=new Map<string,Message>();
    for(const msg of recentMessages||[]) if(!latest.has(msg.conversation_id)) latest.set(msg.conversation_id,msg);
    const mapped=(conversations||[]).map(c=>{
      const peer=(allMembers||[]).find(m=>m.conversation_id===c.id&&m.user_id!==user.id);
      const person=peer?profileMap.get(peer.user_id):null;
      const last=latest.get(c.id);
      return {id:c.id,title:person?.display_name||c.title||"محادثة",username:person?.username||"",lastMessage:last?.body||"ابدأ المحادثة برسالة 👋",updatedAt:last?.created_at||"",peerId:peer?.user_id||""};
    }).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt));
    setThreads(mapped);setLoading(false);
  },[]);

  const loadMessages=useCallback(async(conversationId:string)=>{
    if(!supabase)return;
    const {data,error}=await supabase.from("messages").select("id,conversation_id,sender_id,body,created_at").eq("conversation_id",conversationId).order("created_at",{ascending:true}).limit(300);
    if(!error)setMessages(data||[]);
  },[]);

  useEffect(()=>{void loadThreads();},[loadThreads]);
  useEffect(()=>{
    if(!selected||!supabase)return;
    void loadMessages(selected.id);
    const channel=supabase.channel("emp-space-messages-"+selected.id)
      .on("postgres_changes",{event:"INSERT",schema:"public",table:"messages",filter:"conversation_id=eq."+selected.id},payload=>{
        const incoming=payload.new as Message;
        setMessages(rows=>rows.some(x=>x.id===incoming.id)?rows:[...rows,incoming]);
      }).subscribe();
    return()=>{void supabase?.removeChannel(channel);};
  },[selected?.id,loadMessages]);

  const findPeople=async()=>{
    if(!supabase||search.trim().length<2){setPeople([]);return;}
    const term=search.trim().replace(/[,%()]/g,"");
    const {data,error}=await supabase.from("profiles").select("id,display_name,username").or("username.ilike.%"+term+"%,display_name.ilike.%"+term+"%").neq("id",myId).limit(20);
    if(error){Alert.alert("تعذر البحث",error.message);return;}
    setPeople(data||[]);
  };

  const startChat=async(person:Person)=>{
    if(!supabase)return;
    setBusy(true);
    const {data,error}=await supabase.rpc("create_direct_conversation",{target_user_id:person.id});
    setBusy(false);
    if(error){Alert.alert("تعذر بدء المحادثة",error.message);return;}
    const thread:Thread={id:data,title:person.display_name,username:person.username,lastMessage:"ابدأ المحادثة برسالة 👋",updatedAt:"",peerId:person.id};
    setSearchOpen(false);setSearch("");setPeople([]);
    await loadThreads();setSelected(thread);
  };

  const send=async()=>{
    const body=draft.trim();
    if(!body||!selected||!supabase||busy)return;
    setBusy(true);
    const {error}=await supabase.from("messages").insert({conversation_id:selected.id,sender_id:myId,body});
    setBusy(false);
    if(error){Alert.alert("تعذر إرسال الرسالة",error.message);return;}
    setDraft("");
    await loadMessages(selected.id);await loadThreads();
  };

  if(selected) return <KeyboardAvoidingView style={{flex:1,backgroundColor:palette.bg}} behavior={Platform.OS==="ios"?"padding":undefined} keyboardVerticalOffset={80}>
    <View style={{height:64,flexDirection:"row",alignItems:"center",paddingHorizontal:14,borderBottomWidth:1,borderBottomColor:palette.line,gap:12}}>
      <Pressable onPress={()=>{setSelected(null);setMessages([]);void loadThreads();}} style={{padding:8}}><Ionicons name="arrow-forward" size={23} color={palette.text}/></Pressable>
      <UserAvatar name={selected.title} />
      <View style={{flex:1}}><Text style={{color:palette.text,fontSize:15,fontWeight:"900"}}>{selected.title}</Text><Text style={{color:palette.cyan,fontSize:10}}>@{selected.username}</Text></View>
      <Ionicons name="call-outline" size={20} color={palette.muted}/><Ionicons name="ellipsis-vertical" size={20} color={palette.muted}/>
    </View>
    <ScrollView contentContainerStyle={{padding:15,gap:10,flexGrow:1,justifyContent:"flex-end"}}>
      {messages.length===0&&<Text style={{color:palette.muted,textAlign:"center",marginVertical:30}}>دي بداية محادثتكما. ابعت أول رسالة 👋</Text>}
      {messages.map(message=><View key={message.id} style={{alignSelf:message.sender_id===myId?"flex-start":"flex-end",maxWidth:"84%",backgroundColor:message.sender_id===myId?"#183D70":palette.panel,borderRadius:17,borderBottomRightRadius:message.sender_id===myId?5:17,borderBottomLeftRadius:message.sender_id===myId?17:5,paddingHorizontal:13,paddingVertical:10,borderWidth:1,borderColor:message.sender_id===myId?"#2D67B3":palette.line}}>
        <Text style={{color:palette.text,fontSize:14,lineHeight:21}}>{message.body}</Text>
        <Text style={{color:"#A8B9D4",fontSize:9,textAlign:"right",marginTop:5}}>{new Date(message.created_at).toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"})}  ✓✓</Text>
      </View>)}
    </ScrollView>
    <View style={{flexDirection:"row",alignItems:"flex-end",gap:9,padding:12,borderTopWidth:1,borderTopColor:palette.line}}>
      <Pressable style={{width:42,height:42,borderRadius:21,backgroundColor:palette.panel2,alignItems:"center",justifyContent:"center"}}><Ionicons name="add" size={24} color={palette.cyan}/></Pressable>
      <TextInput value={draft} onChangeText={setDraft} placeholder="اكتب رسالة..." placeholderTextColor={palette.muted} multiline style={{flex:1,maxHeight:110,minHeight:42,borderRadius:18,backgroundColor:palette.panel,color:palette.text,paddingHorizontal:14,paddingVertical:10,textAlign:"right"}}/>
      <Pressable onPress={send} disabled={!draft.trim()||busy} style={{width:42,height:42,borderRadius:21,backgroundColor:palette.blue,alignItems:"center",justifyContent:"center",opacity:!draft.trim()||busy?0.5:1}}><Ionicons name="send" size={18} color="#fff"/></Pressable>
    </View>
  </KeyboardAvoidingView>;

  return <View style={{flex:1,backgroundColor:palette.bg}}>
    <View style={{padding:16,paddingBottom:10,flexDirection:"row",alignItems:"center",justifyContent:"space-between"}}>
      <View><Text style={{color:palette.text,fontSize:21,fontWeight:"900"}}>المحادثات</Text><Text style={{color:palette.muted,fontSize:11,marginTop:4}}>رسائلك الخاصة على EMP Space</Text></View>
      <Pressable onPress={()=>setSearchOpen(v=>!v)} style={{width:44,height:44,borderRadius:15,backgroundColor:palette.panel2,alignItems:"center",justifyContent:"center"}}><Ionicons name={searchOpen?"close":"create-outline"} size={22} color={palette.cyan}/></Pressable>
    </View>
    {searchOpen&&<View style={{paddingHorizontal:16,paddingBottom:12}}>
      <View style={{flexDirection:"row",gap:8}}>
        <TextInput value={search} onChangeText={setSearch} onSubmitEditing={findPeople} placeholder="ابحث باسم المستخدم أو الاسم" placeholderTextColor={palette.muted} style={{flex:1,height:46,borderRadius:13,backgroundColor:palette.panel,borderWidth:1,borderColor:palette.line,color:palette.text,paddingHorizontal:13,textAlign:"right"}}/>
        <Pressable onPress={findPeople} style={{paddingHorizontal:15,justifyContent:"center",borderRadius:13,backgroundColor:palette.blue}}><Text style={{color:"#fff",fontWeight:"800"}}>بحث</Text></Pressable>
      </View>
      {people.map(person=><Pressable key={person.id} onPress={()=>void startChat(person)} style={{flexDirection:"row",alignItems:"center",gap:11,padding:11,borderBottomWidth:1,borderBottomColor:palette.line}}>
        <UserAvatar name={person.display_name}/><View style={{flex:1}}><Text style={{color:palette.text,fontWeight:"800"}}>{person.display_name}</Text><Text style={{color:palette.cyan,fontSize:11}}>@{person.username}</Text></View><Ionicons name="chatbubble-ellipses-outline" size={20} color={palette.cyan}/>
      </Pressable>)}
    </View>}
    <ScrollView contentContainerStyle={{paddingHorizontal:14,paddingBottom:30}}>
      {loading?<Text style={{color:palette.muted,textAlign:"center",padding:28}}>جارٍ تحميل المحادثات...</Text>:threads.length===0?<View style={{alignItems:"center",padding:35}}>
        <Ionicons name="chatbubbles-outline" size={48} color={palette.cyan}/><Text style={{color:palette.text,fontSize:16,fontWeight:"900",marginTop:15}}>مفيش محادثات لسه</Text><Text style={{color:palette.muted,fontSize:12,textAlign:"center",marginTop:7}}>ابدأ محادثة جديدة بالضغط على زر الكتابة وابحث عن اسم المستخدم.</Text>
      </View>:threads.map((thread,index)=><Pressable key={thread.id} onPress={()=>setSelected(thread)} style={{flexDirection:"row",alignItems:"center",gap:12,paddingVertical:13,borderBottomWidth:1,borderBottomColor:palette.line}}>
        <View><UserAvatar name={thread.title} color={index%2?"#6546A8":"#176B91"}/><View style={{position:"absolute",bottom:0,right:0,width:11,height:11,borderRadius:6,backgroundColor:"#35D39A",borderWidth:2,borderColor:palette.bg}}/></View>
        <View style={{flex:1}}>
          <View style={{flexDirection:"row",justifyContent:"space-between",alignItems:"center"}}><Text style={{color:palette.text,fontSize:14,fontWeight:"900"}}>{thread.title}</Text><Text style={{color:palette.muted,fontSize:9}}>{thread.updatedAt?new Date(thread.updatedAt).toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"}):""}</Text></View>
          <Text numberOfLines={1} style={{color:palette.muted,fontSize:12,marginTop:6}}>{thread.lastMessage}</Text>
        </View>
      </Pressable>)}
    </ScrollView>
  </View>;
}
