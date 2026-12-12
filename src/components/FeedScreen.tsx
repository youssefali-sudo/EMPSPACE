import React, { useCallback, useEffect, useState } from "react";
import { Alert, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { supabase } from "../lib/supabase";

const C={bg:"#080D1B",panel:"#111A2D",line:"#24324C",text:"#F4F7FF",muted:"#91A0BA",blue:"#3987FF",cyan:"#19D4E8",green:"#22C55E",purple:"#8B5CF6"};
type Post={id:string;body:string;created_at:string;author_id:string;author_name:string;username:string};
type Sticker={id:string;title:string;icon_name:string;accent:string;glow:string};
type Reaction={post_id:string;user_id:string;reaction_id:string};

function Avatar({name}:{name:string}){return <View style={{width:42,height:42,borderRadius:21,backgroundColor:"#263F78",alignItems:"center",justifyContent:"center"}}><Text style={{color:"#fff",fontWeight:"900",fontSize:17}}>{(name||"E").slice(0,1).toUpperCase()}</Text></View>}

export function FeedScreen(){
 const [posts,setPosts]=useState<Post[]>([]);
 const [draft,setDraft]=useState("");
 const [commentDrafts,setCommentDrafts]=useState<Record<string,string>>({});
 const [comments,setComments]=useState<Record<string,any[]>>({});
 const [expanded,setExpanded]=useState<string|null>(null);
 const [likes,setLikes]=useState<Array<{post_id:string;user_id:string}>>([]);
 const [reposts,setReposts]=useState<Array<{post_id:string;user_id:string}>>([]);
 const [stickers,setStickers]=useState<Sticker[]>([]);
 const [reactionRows,setReactionRows]=useState<Reaction[]>([]);
 const [following,setFollowing]=useState<string[]>([]);
 const [myId,setMyId]=useState("");
 const [loading,setLoading]=useState(true);
 const [busy,setBusy]=useState(false);

 const load=useCallback(async()=>{
  if(!supabase){setLoading(false);return;}
  const {data:{user}}=await supabase.auth.getUser();
  if(!user){setLoading(false);return;} setMyId(user.id);
  const [p,l,c,r,s,rr,f]=await Promise.all([
   supabase.from("posts").select("id,body,created_at,author_id").order("created_at",{ascending:false}).limit(60),
   supabase.from("post_likes").select("post_id,user_id"),
   supabase.from("post_comments").select("id,post_id,author_id,body,created_at").order("created_at",{ascending:true}).limit(250),
   supabase.from("post_reposts").select("post_id,user_id"),
   supabase.from("sticker_reactions").select("id,title,icon_name,accent,glow").order("sort_order"),
   supabase.from("post_sticker_reactions").select("post_id,user_id,reaction_id"),
   supabase.from("follows").select("followed_id").eq("follower_id",user.id)
  ]);
  const ids=[...new Set((p.data||[]).map(x=>x.author_id))];
  const {data:profiles}=ids.length?await supabase.from("profiles").select("id,display_name,username").in("id",ids):{data:[]};
  const map=new Map((profiles||[]).map(x=>[x.id,x]));
  setPosts((p.data||[]).map(x=>({id:x.id,body:x.body,created_at:x.created_at,author_id:x.author_id,author_name:map.get(x.author_id)?.display_name||"EMP user",username:map.get(x.author_id)?.username||"user"})));
  const commentRows=c.data||[]; const commentAuthorIds=[...new Set(commentRows.map(x=>x.author_id))];
  const {data:commentProfiles}=commentAuthorIds.length?await supabase.from("profiles").select("id,display_name,username").in("id",commentAuthorIds):{data:[]};
  const cm=new Map((commentProfiles||[]).map(x=>[x.id,x]));
  const grouped:Record<string,any[]>={}; for(const row of commentRows){(grouped[row.post_id] ||= []).push({...row,author_name:cm.get(row.author_id)?.display_name||"EMP user",username:cm.get(row.author_id)?.username||"user"});}
  setComments(grouped);setLikes(l.data||[]);setReposts(r.data||[]);setStickers(s.data||[]);setReactionRows(rr.data||[]);setFollowing((f.data||[]).map(x=>x.followed_id));setLoading(false);
 },[]);
 useEffect(()=>{void load();},[load]);
 useEffect(()=>{
  if(!supabase)return;
  const live=supabase.channel("emp-space-live-feed")
   .on("postgres_changes",{event:"*",schema:"public",table:"posts"},()=>{void load();})
   .on("postgres_changes",{event:"*",schema:"public",table:"post_comments"},()=>{void load();})
   .on("postgres_changes",{event:"*",schema:"public",table:"post_likes"},()=>{void load();})
   .on("postgres_changes",{event:"*",schema:"public",table:"post_reposts"},()=>{void load();})
   .on("postgres_changes",{event:"*",schema:"public",table:"post_sticker_reactions"},()=>{void load();})
   .subscribe();
  return ()=>{void supabase?.removeChannel(live);};
 },[load]);

 const publish=async()=>{const body=draft.trim();if(!body||!supabase||busy)return;setBusy(true);const {error}=await supabase.from("posts").insert({author_id:myId,body});setBusy(false);if(error){Alert.alert("تعذر النشر",error.message);return;}setDraft("");await load();};
 const toggleLike=async(postId:string)=>{if(!supabase)return;const has=likes.some(x=>x.post_id===postId&&x.user_id===myId);const result=has?await supabase.from("post_likes").delete().eq("post_id",postId).eq("user_id",myId):await supabase.from("post_likes").insert({post_id:postId,user_id:myId});if(result.error){Alert.alert("تعذر تنفيذ الإعجاب",result.error.message);return;}setLikes(rows=>has?rows.filter(x=>!(x.post_id===postId&&x.user_id===myId)):[...rows,{post_id:postId,user_id:myId}]);};
 const toggleRepost=async(postId:string)=>{if(!supabase)return;const has=reposts.some(x=>x.post_id===postId&&x.user_id===myId);const result=has?await supabase.from("post_reposts").delete().eq("post_id",postId).eq("user_id",myId):await supabase.from("post_reposts").insert({post_id:postId,user_id:myId});if(result.error){Alert.alert("تعذر إعادة النشر",result.error.message);return;}setReposts(rows=>has?rows.filter(x=>!(x.post_id===postId&&x.user_id===myId)):[...rows,{post_id:postId,user_id:myId}]);};
 const addComment=async(postId:string)=>{const body=(commentDrafts[postId]||"").trim();if(!body||!supabase)return;const {error}=await supabase.from("post_comments").insert({post_id:postId,author_id:myId,body});if(error){Alert.alert("تعذر إرسال التعليق",error.message);return;}setCommentDrafts(v=>({...v,[postId]:""}));await load();};
 const toggleFollow=async(authorId:string)=>{if(!supabase||authorId===myId)return;const has=following.includes(authorId);const result=has?await supabase.from("follows").delete().eq("follower_id",myId).eq("followed_id",authorId):await supabase.from("follows").insert({follower_id:myId,followed_id:authorId});if(result.error){Alert.alert("تعذر تحديث المتابعة",result.error.message);return;}setFollowing(v=>has?v.filter(x=>x!==authorId):[...v,authorId]);};
 const toggleSticker=async(postId:string,reactionId:string)=>{if(!supabase)return;const has=reactionRows.some(x=>x.post_id===postId&&x.user_id===myId&&x.reaction_id===reactionId);const result=has?await supabase.from("post_sticker_reactions").delete().eq("post_id",postId).eq("user_id",myId).eq("reaction_id",reactionId):await supabase.from("post_sticker_reactions").insert({post_id:postId,user_id:myId,reaction_id:reactionId});if(!result.error)setReactionRows(rows=>has?rows.filter(x=>!(x.post_id===postId&&x.user_id===myId&&x.reaction_id===reactionId)):[...rows,{post_id:postId,user_id:myId,reaction_id:reactionId}]);};

 return <ScrollView style={{flex:1,backgroundColor:C.bg}} contentContainerStyle={{padding:15,paddingBottom:30}}>
  <View style={{padding:15,borderRadius:17,backgroundColor:C.panel,borderWidth:1,borderColor:C.line,marginBottom:15}}>
   <Text style={{color:C.text,fontSize:15,fontWeight:"900",marginBottom:10}}>ماذا يحدث في عالمك؟</Text>
   <TextInput value={draft} onChangeText={setDraft} multiline placeholder="اكتب منشورًا..." placeholderTextColor={C.muted} style={{minHeight:76,color:C.text,textAlign:"right",fontSize:14}}/>
   <View style={{flexDirection:"row",justifyContent:"space-between",alignItems:"center",borderTopWidth:1,borderTopColor:C.line,paddingTop:11}}>
    <View style={{flexDirection:"row",gap:16}}><Ionicons name="image-outline" size={20} color={C.cyan}/><Ionicons name="videocam-outline" size={20} color={C.cyan}/><Ionicons name="bar-chart-outline" size={20} color={C.cyan}/></View>
    <Pressable onPress={publish} disabled={!draft.trim()||busy} style={{backgroundColor:C.blue,paddingHorizontal:20,paddingVertical:9,borderRadius:20,opacity:!draft.trim()||busy?0.5:1}}><Text style={{color:"#fff",fontWeight:"900"}}>{busy?"جارٍ النشر":"نشر"}</Text></Pressable>
   </View>
  </View>
  {loading?<Text style={{color:C.muted,textAlign:"center",padding:25}}>جارٍ تحميل الخط الزمني...</Text>:posts.length===0?<Text style={{color:C.muted,textAlign:"center",padding:25}}>لا توجد منشورات بعد. كن أول من ينشر.</Text>:posts.map(post=>{
   const liked=likes.some(x=>x.post_id===post.id&&x.user_id===myId);const reposted=reposts.some(x=>x.post_id===post.id&&x.user_id===myId);const postComments=comments[post.id]||[];
   return <View key={post.id} style={{backgroundColor:C.panel,borderWidth:1,borderColor:C.line,borderRadius:17,padding:15,marginBottom:13}}>
    <View style={{flexDirection:"row",alignItems:"center",gap:10}}>
     <Avatar name={post.author_name}/><View style={{flex:1}}><Text style={{color:C.text,fontSize:13,fontWeight:"900"}}>{post.author_name}</Text><Text style={{color:C.muted,fontSize:10}}>@{post.username} · {new Date(post.created_at).toLocaleString()}</Text></View>
     {post.author_id!==myId&&<Pressable onPress={()=>void toggleFollow(post.author_id)} style={{borderWidth:1,borderColor:C.blue,borderRadius:15,paddingHorizontal:11,paddingVertical:6}}><Text style={{color:C.cyan,fontSize:10,fontWeight:"800"}}>{following.includes(post.author_id)?"تتابعه":"متابعة +"}</Text></Pressable>}
     <Ionicons name="ellipsis-horizontal" color={C.muted} size={19}/>
    </View>
    <Text style={{color:C.text,fontSize:14,lineHeight:24,textAlign:"right",marginTop:15}}>{post.body}</Text>
    <View style={{flexDirection:"row",flexWrap:"wrap",gap:7,marginTop:13}}>
     {stickers.map(st=>{const count=reactionRows.filter(x=>x.post_id===post.id&&x.reaction_id===st.id).length;const active=reactionRows.some(x=>x.post_id===post.id&&x.user_id===myId&&x.reaction_id===st.id);return <Pressable key={st.id} onPress={()=>void toggleSticker(post.id,st.id)} style={{flexDirection:"row",alignItems:"center",gap:5,paddingHorizontal:8,paddingVertical:6,borderRadius:16,borderWidth:1,borderColor:active?st.accent:C.line,backgroundColor:active?st.glow+"33":"#0B1324"}}><Ionicons name={st.icon_name as any} size={14} color={st.accent}/><Text style={{color:active?st.accent:C.muted,fontSize:9,fontWeight:"800"}}>{st.title}</Text><Text style={{color:C.text,fontSize:9}}>{count}</Text></Pressable>;})}
    </View>
    <View style={{flexDirection:"row",justifyContent:"space-around",borderTopWidth:1,borderTopColor:C.line,marginTop:14,paddingTop:12}}>
     <Pressable onPress={()=>void toggleLike(post.id)} style={{flexDirection:"row",alignItems:"center",gap:6}}><Ionicons name={liked?"heart":"heart-outline"} size={19} color={liked?"#FF5D8F":C.muted}/><Text style={{color:liked?"#FF5D8F":C.muted,fontSize:11}}>{likes.filter(x=>x.post_id===post.id).length}</Text></Pressable>
     <Pressable onPress={()=>setExpanded(expanded===post.id?null:post.id)} style={{flexDirection:"row",alignItems:"center",gap:6}}><Ionicons name="chatbubble-outline" size={18} color={C.muted}/><Text style={{color:C.muted,fontSize:11}}>{postComments.length}</Text></Pressable>
     <Pressable onPress={()=>void toggleRepost(post.id)} style={{flexDirection:"row",alignItems:"center",gap:6}}><Ionicons name="repeat" size={19} color={reposted?C.green:C.muted}/><Text style={{color:reposted?C.green:C.muted,fontSize:11}}>{reposts.filter(x=>x.post_id===post.id).length}</Text></Pressable>
     <Pressable onPress={()=>Alert.alert("مشاركة","مشاركة الرابط ستضاف مع نظام الروابط العامة.")}><Ionicons name="share-outline" size={18} color={C.muted}/></Pressable>
    </View>
    {expanded===post.id&&<View style={{marginTop:13,borderTopWidth:1,borderTopColor:C.line,paddingTop:12}}>
     {postComments.map(comment=><View key={comment.id} style={{paddingVertical:7}}><Text style={{color:C.cyan,fontSize:10,fontWeight:"800"}}>@{comment.username}</Text><Text style={{color:C.text,fontSize:12,marginTop:3,textAlign:"right"}}>{comment.body}</Text></View>)}
     <View style={{flexDirection:"row",alignItems:"center",gap:7,marginTop:8}}><TextInput value={commentDrafts[post.id]||""} onChangeText={v=>setCommentDrafts(x=>({...x,[post.id]:v}))} placeholder="اكتب تعليقًا..." placeholderTextColor={C.muted} style={{flex:1,color:C.text,backgroundColor:"#0B1425",borderRadius:12,paddingHorizontal:12,height:42,textAlign:"right"}}/><Pressable onPress={()=>void addComment(post.id)} style={{backgroundColor:C.blue,padding:11,borderRadius:12}}><Ionicons name="send" size={16} color="#fff"/></Pressable></View>
    </View>}
   </View>;
  })}
 </ScrollView>;
}
