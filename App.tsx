import React, { useEffect, useState } from "react";
import { supabase } from "./src/lib/supabase";
import { AuthGate } from "./src/components/AuthGate";
import { SafeAreaView, View, Text, TextInput, ScrollView, Pressable, StyleSheet, StatusBar } from "react-native";
import { Ionicons } from "@expo/vector-icons";

type Tab = "Chats" | "Feed" | "Channels" | "EMP AI" | "Collectibles";
const C = { bg:"#080D1B", panel:"#111A2D", panel2:"#17233A", line:"#24324C", text:"#F4F7FF", muted:"#91A0BA", blue:"#3987FF", cyan:"#19D4E8", purple:"#8B5CF6", green:"#35D39A" };

const chats = [
  {name:"EMP Community",handle:"@empcommunity",message:"أهلاً بيكم في مساحة EMP الجديدة ✨",time:"12:42",unread:"4",color:"#6C5CE7",initial:"E"},
  {name:"Youssef",handle:"@youssef",message:"تمام، نبدأ المرحلة الأولى.",time:"11:18",unread:"2",color:"#168AAD",initial:"Y"},
  {name:"EMP AI",handle:"@emp_ai",message:"أنا جاهز أساعدك في أي وقت.",time:"أمس",unread:"",color:"#237A68",initial:"✦"},
  {name:"Design Lab",handle:"@designlab",message:"تم نشر تصميم جديد",time:"أمس",unread:"",color:"#B45BCB",initial:"D"}
];
function Brand(){return <View style={s.brand}><View style={s.brandMark}><Text style={s.brandE}>E</Text><View style={s.orbit}/></View><View><Text style={s.brandName}>EMP <Text style={{color:C.cyan}}>SPACE</Text></Text><Text style={s.brandSub}>YOUR DIGITAL UNIVERSE</Text></View></View>}
function Avatar({initial,color,size=52}:{initial:string;color:string;size?:number}){return <View style={{width:size,height:size,borderRadius:size/2,backgroundColor:color,alignItems:"center",justifyContent:"center",borderWidth:1,borderColor:"#FFFFFF22"}}><Text style={{color:"#fff",fontSize:size*.38,fontWeight:"800"}}>{initial}</Text></View>}
function Header({tab,onMenu}:{tab:Tab;onMenu:()=>void}){return <View style={s.header}><Pressable onPress={onMenu} style={s.iconBtn}><Ionicons name="menu" size={25} color={C.text}/></Pressable><View style={{flex:1,alignItems:"center"}}><Text style={s.headerTitle}>{tab==="EMP AI"?"EMP AI":tab==="Feed"?"الرئيسية":tab==="Channels"?"القنوات":tab==="Collectibles"?"المقتنيات":"المحادثات"}</Text><View style={s.secure}><View style={s.dot}/><Text style={s.secureText}>EMP SPACE</Text></View></View><Pressable style={s.iconBtn}><Ionicons name="search" size={22} color={C.text}/></Pressable></View>}
function ChatScreen(){return <ScrollView contentContainerStyle={s.content}><ScrollView horizontal showsHorizontalScrollIndicator={false} style={{marginBottom:22}}><View style={s.story}><View style={[s.storyRing,{borderColor:C.cyan}]}><Avatar initial="+" color={C.panel2} size={48}/></View><Text style={s.storyName}>قصتك</Text></View>{chats.map((c,i)=><View style={s.story} key={c.handle}><View style={[s.storyRing,{borderColor:i%2?C.purple:C.blue}]}><Avatar initial={c.initial} color={c.color} size={48}/></View><Text style={s.storyName}>{c.name.split(" ")[0]}</Text></View>)}</ScrollView><View style={s.sectionRow}><Text style={s.sectionTitle}>كل المحادثات</Text><Text style={s.muted}>الأحدث أولاً</Text></View>{chats.map(c=><Pressable key={c.handle} style={s.chatRow}><Avatar initial={c.initial} color={c.color}/><View style={s.chatInfo}><View style={s.chatTop}><Text style={s.chatName}>{c.name}</Text><Text style={s.time}>{c.time}</Text></View><View style={s.chatBottom}><Text numberOfLines={1} style={s.lastMessage}>{c.message}</Text>{!!c.unread&&<View style={s.unread}><Text style={s.unreadText}>{c.unread}</Text></View>}</View></View></Pressable>)}</ScrollView>}
function FeedScreen(){
  const [posts,setPosts]=useState<Array<{id:string;body:string;created_at:string;author_id:string;author_name:string;username:string}>>([]);
  const [draft,setDraft]=useState("");
  const [loading,setLoading]=useState(true);
  const [sending,setSending]=useState(false);
  const [myUserId,setMyUserId]=useState<string|null>(null);
  const [stickers,setStickers]=useState<Array<{id:string;title:string;icon_name:string;accent:string;glow:string}>>([]);
  const [reactionRows,setReactionRows]=useState<Array<{post_id:string;user_id:string;reaction_id:string}>>([]);
  const loadPosts=async()=>{
    if(!supabase){setLoading(false);return;}
    const {data:{user}}=await supabase.auth.getUser();
    if(user)setMyUserId(user.id);
    const [postResult,stickerResult,reactionResult]=await Promise.all([
      supabase.from("posts").select("id,body,created_at,author_id").order("created_at",{ascending:false}).limit(50),
      supabase.from("sticker_reactions").select("id,title,icon_name,accent,glow").order("sort_order"),
      supabase.from("post_sticker_reactions").select("post_id,user_id,reaction_id")
    ]);
    if(postResult.error){setLoading(false);return;}
    const ids=[...new Set((postResult.data||[]).map(p=>p.author_id))];
    const {data:profiles}=ids.length?await supabase.from("profiles").select("id,display_name,username").in("id",ids):{data:[]};
    const byId=new Map((profiles||[]).map(p=>[p.id,p]));
    setPosts((postResult.data||[]).map(p=>({id:p.id,body:p.body,created_at:p.created_at,author_id:p.author_id,author_name:byId.get(p.author_id)?.display_name||"EMP Space user",username:byId.get(p.author_id)?.username||"user"})));
    setStickers(stickerResult.data||[]);
    setReactionRows(reactionResult.data||[]);
    setLoading(false);
  };
  useEffect(()=>{void loadPosts();},[]);
  const publish=async()=>{
    const body=draft.trim();
    if(!body||!supabase||sending)return;
    setSending(true);
    const {data:{user}}=await supabase.auth.getUser();
    if(!user){setSending(false);return;}
    const {error}=await supabase.from("posts").insert({author_id:user.id,body});
    setSending(false);
    if(error)return;
    setDraft("");
    await loadPosts();
  };
  const toggleSticker=async(postId:string,reactionId:string)=>{
    if(!supabase||!myUserId)return;
    const existing=reactionRows.find(r=>r.post_id===postId&&r.user_id===myUserId&&r.reaction_id===reactionId);
    if(existing){
      const {error}=await supabase.from("post_sticker_reactions").delete().eq("post_id",postId).eq("user_id",myUserId).eq("reaction_id",reactionId);
      if(!error)setReactionRows(rows=>rows.filter(r=>!(r.post_id===postId&&r.user_id===myUserId&&r.reaction_id===reactionId)));
    }else{
      const {error}=await supabase.from("post_sticker_reactions").insert({post_id:postId,user_id:myUserId,reaction_id:reactionId});
      if(!error)setReactionRows(rows=>[...rows,{post_id:postId,user_id:myUserId,reaction_id:reactionId}]);
    }
  };
  return <ScrollView contentContainerStyle={s.content}>
    <View style={s.composer}>
      <Avatar initial="Y" color={C.blue} size={42}/>
      <TextInput value={draft} onChangeText={setDraft} placeholder="إيه اللي حابب تشاركه؟" placeholderTextColor={C.muted} style={{flex:1,color:C.text,minHeight:42}} multiline/>
      <Pressable onPress={publish} disabled={!draft.trim()||sending} style={{backgroundColor:C.blue,paddingHorizontal:13,paddingVertical:9,borderRadius:18,opacity:(!draft.trim()||sending)?0.5:1}}>
        <Text style={{color:"#fff",fontSize:11,fontWeight:"800"}}>{sending?"...":"نشر"}</Text>
      </Pressable>
    </View>
    {loading?<Text style={[s.muted,{textAlign:"center",padding:24}]}>جارٍ تحميل المنشورات...</Text>:posts.length===0?<Text style={[s.muted,{textAlign:"center",padding:24}]}>لسه مفيش منشورات. ابدأ أول منشور في EMP Space.</Text>:posts.map(post=><View style={s.post} key={post.id}>
      <View style={s.postHead}>
        <Avatar initial={(post.author_name||"E").slice(0,1)} color={post.author_id===myUserId?C.blue:C.purple} size={42}/>
        <View style={{flex:1}}>
          <Text style={s.chatName}>{post.author_name}</Text>
          <Text style={s.muted}>@{post.username} · {new Date(post.created_at).toLocaleString()}</Text>
        </View>
        {post.author_id===myUserId&&<Text style={{color:C.cyan,fontSize:10}}>أنت</Text>}
      </View>
      <Text style={s.postText}>{post.body}</Text>
      <View style={{flexDirection:"row",flexWrap:"wrap",gap:8,marginTop:15}}>
        {stickers.map(sticker=>{
          const count=reactionRows.filter(r=>r.post_id===post.id&&r.reaction_id===sticker.id).length;
          const active=reactionRows.some(r=>r.post_id===post.id&&r.user_id===myUserId&&r.reaction_id===sticker.id);
          return <Pressable key={sticker.id} onPress={()=>void toggleSticker(post.id,sticker.id)} style={{flexDirection:"row",alignItems:"center",gap:6,paddingHorizontal:9,paddingVertical:7,borderRadius:18,borderWidth:1,borderColor:active?sticker.accent:"#334155",backgroundColor:active?sticker.glow+"33":"#0B1324"}}>
            <View style={{width:24,height:24,borderRadius:12,alignItems:"center",justifyContent:"center",backgroundColor:sticker.accent+"22",shadowColor:sticker.glow,shadowOpacity:.8,shadowRadius:7,elevation:4}}>
              <Ionicons name={sticker.icon_name as any} size={15} color={sticker.accent}/>
            </View>
            <Text style={{color:active?sticker.accent:C.muted,fontSize:10,fontWeight:"800"}}>{sticker.title}</Text>
            <Text style={{color:C.text,fontSize:10,fontWeight:"900"}}>{count}</Text>
          </Pressable>;
        })}
      </View>
    </View>)}
  </ScrollView>;
}
function ChannelsScreen(){return <ScrollView contentContainerStyle={s.content}><Text style={s.sectionTitle}>اكتشف القنوات</Text><Text style={[s.muted,{marginTop:6,marginBottom:18}]}>تابع المجتمعات والمحتوى اللي يهمك</Text>{[{n:"EMP Official",d:"الأخبار والتحديثات الرسمية لمنظومة EMP",i:"E",c:C.purple},{n:"Tech & Development",d:"التقنية والبرمجة وصناعة المنتجات",i:"T",c:C.blue},{n:"Creative Space",d:"التصميم والإبداع والأفكار الجديدة",i:"✦",c:"#B45BCB"}].map(x=><View style={s.channel} key={x.n}><Avatar initial={x.i} color={x.c}/><View style={{flex:1}}><Text style={s.chatName}>{x.n}</Text><Text style={s.lastMessage}>{x.d}</Text></View><Pressable style={s.follow}><Text style={s.followText}>متابعة</Text></Pressable></View>)}</ScrollView>}
function CollectiblesScreen(){
 const [items,setItems]=useState<any[]>([]);
 const [owned,setOwned]=useState<string[]>([]);
 const [busy,setBusy]=useState(false);
 const [loading,setLoading]=useState(true);
 const [notice,setNotice]=useState("");
 const load=async()=>{
  if(!supabase){setLoading(false);return;}
  const {data:{user}}=await supabase.auth.getUser();
  if(!user){setLoading(false);return;}
  const [catalog,inventory]=await Promise.all([
   supabase.from("collectibles").select("id,title,description,rarity,icon_name,accent,glow,is_starter").order("sort_order"),
   supabase.from("user_collectibles").select("collectible_id").eq("user_id",user.id)
  ]);
  setItems(catalog.data||[]);setOwned((inventory.data||[]).map(x=>x.collectible_id));setLoading(false);
 };
 useEffect(()=>{void load();},[]);
 const claim=async()=>{
  if(!supabase||busy)return;
  setBusy(true);setNotice("");
  const {error}=await supabase.rpc("claim_starter_collectibles");
  setBusy(false);
  if(error){setNotice("تعذر الاستلام. شغّل تحديث قاعدة البيانات أولاً.");return;}
  setNotice("وصلت مقتنيات البداية إلى مجموعتك ✦");await load();
 };
 const rarity=(v:string)=>v==="legendary"?"أسطوري":v==="epic"?"ملحمي":v==="rare"?"نادر":"شائع";
 return <ScrollView contentContainerStyle={s.content}>
  <View style={{padding:20,borderRadius:22,backgroundColor:"#142344",borderWidth:1,borderColor:"#536DAD",marginBottom:18,overflow:"hidden"}}>
   <Text style={{color:"#9CB7E8",fontSize:10,fontWeight:"900",letterSpacing:1}}>EMP SPACE · COLLECTION</Text>
   <Text style={{color:"#FFFFFF",fontSize:24,fontWeight:"900",marginTop:8}}>مقتنياتك الرقمية</Text>
   <Text style={{color:"#B6C5E0",fontSize:12,marginTop:6}}>قطع لامعة وشارات نادرة تميز حضورك في EMP.</Text>
   <Text style={{color:"#7DEBFF",fontSize:30,fontWeight:"900",marginTop:14}}>{owned.length} <Text style={{fontSize:11,color:"#B6C5E0"}}>قطعة في مجموعتك</Text></Text>
  </View>
  <View style={{flexDirection:"row",justifyContent:"space-between",marginBottom:12}}><Text style={s.sectionTitle}>المعرض</Text><Text style={s.muted}>{items.length} مقتنيات</Text></View>
  {loading?<Text style={[s.muted,{padding:24,textAlign:"center"}]}>جارٍ تحميل المقتنيات...</Text>:<View style={{flexDirection:"row",flexWrap:"wrap",gap:12}}>
   {items.map(item=>{
    const has=owned.includes(item.id);
    return <View key={item.id} style={{width:"47.5%",padding:12,borderRadius:19,backgroundColor:"#111A2D",borderWidth:1,borderColor:has?item.accent:"#2A3852",shadowColor:item.glow,shadowOpacity:has?0.55:0.16,shadowRadius:13,elevation:has?8:2}}>
     <View style={{height:104,borderRadius:15,alignItems:"center",justifyContent:"center",backgroundColor:item.glow+"22",borderWidth:1,borderColor:item.accent+"66"}}>
      <View style={{position:"absolute",width:76,height:76,borderRadius:40,borderWidth:1,borderColor:item.accent+"99",shadowColor:item.glow,shadowOpacity:1,shadowRadius:20,elevation:8}}/>
      <View style={{width:58,height:58,borderRadius:19,alignItems:"center",justifyContent:"center",backgroundColor:item.accent+"28",borderWidth:1,borderColor:item.accent,transform:[{rotate:"-8deg"}],shadowColor:item.glow,shadowOpacity:1,shadowRadius:16,elevation:9}}>
       <Ionicons name={item.icon_name as any} size={32} color={item.accent}/>
      </View>
      <View style={{position:"absolute",top:12,right:14,width:6,height:6,borderRadius:4,backgroundColor:"#FFFFFF",shadowColor:"#FFFFFF",shadowOpacity:1,shadowRadius:8}}/>
     </View>
     <Text numberOfLines={1} style={{color:C.text,fontSize:12,fontWeight:"900",marginTop:10}}>{item.title}</Text>
     <Text style={{color:item.accent,fontSize:10,fontWeight:"900",marginTop:4}}>{rarity(item.rarity)}</Text>
     <Text numberOfLines={2} style={{color:C.muted,fontSize:9,marginTop:5,lineHeight:14}}>{item.description}</Text>
     <Text style={{color:has?item.accent:C.muted,fontSize:9,fontWeight:"900",marginTop:9}}>{has?"✓ في مجموعتك":"غير مقتناة"}</Text>
    </View>;
   })}
  </View>}
  <Pressable onPress={claim} disabled={busy} style={{marginTop:18,padding:15,borderRadius:16,backgroundColor:"#28447F",borderWidth:1,borderColor:"#7398F5",alignItems:"center",opacity:busy?0.6:1}}>
   <Text style={{color:"#FFFFFF",fontSize:13,fontWeight:"900"}}>{busy?"جارٍ الاستلام...":"استلام مجموعة البداية المجانية ✦"}</Text>
  </Pressable>
  {!!notice&&<Text style={{color:C.cyan,fontSize:11,textAlign:"center",marginTop:10}}>{notice}</Text>}
  <Text style={{color:C.muted,fontSize:9,textAlign:"center",marginTop:12}}>المقتنيات تجميلية داخل التطبيق ولا تمثل أصولاً مالية.</Text>
 </ScrollView>;
}
function AiScreen(){return <View style={[s.content,{flex:1}]}><View style={s.aiHero}><View style={s.aiOrb}><Ionicons name="sparkles" size={38} color="#fff"/></View><Text style={s.aiTitle}>EMP AI</Text><Text style={s.aiSub}>ذكاء يساعدك تصنع أكثر</Text><Text style={s.aiDescription}>اسأل، ابتكر، لخّص، وخطط لمشاريعك — كل ده من مساحة واحدة.</Text></View><View style={s.suggestions}><Text style={s.sectionTitle}>ابدأ بسؤال</Text>{["لخّص لي فكرة في 3 نقاط","ساعدني أكتب منشور مميز","اقترح أفكار لمشروعي"].map(t=><View style={s.suggestion} key={t}><Text style={s.suggestionText}>{t}</Text><Ionicons name="arrow-up" color={C.cyan} size={18}/></View>)}</View><View style={s.aiInput}><TextInput placeholder="اكتب رسالتك إلى EMP AI..." placeholderTextColor={C.muted} style={s.input}/><Pressable style={s.send}><Ionicons name="arrow-up" color="#fff" size={21}/></Pressable></View></View>}
function Drawer({close,profile,onSignOut,onOpenCollectibles}:{close:()=>void;profile:{display_name:string;username:string;bio?:string}|null;onSignOut:()=>void;onOpenCollectibles:()=>void}){return <View style={s.drawerWrap}><Pressable style={s.scrim} onPress={close}/><View style={s.drawer}><View style={s.drawerHero}><Brand/><View style={{height:20}}/><Avatar initial="Y" color={C.blue} size={62}/><Text style={s.drawerName}>{profile?.display_name || "EMP Space user"}</Text><Text style={s.muted}>@{profile?.username || "new_user"}</Text>{!!profile?.bio&&<Text style={[s.muted,{marginTop:6}]}>{profile.bio}</Text>}<Text style={s.balance}>🍎 0 تفاحة     ·     🪙 0 توكن</Text></View>{["ملفي الشخصي","تحدي البريميوم · 100 دعوة","إنشاء قناة جديدة","مصنع البوتات","المقتنيات الرقمية والمحفظة","الإعدادات والخصوصية"].map((x,i)=><Pressable style={s.drawerItem} key={x} onPress={()=>{close();if(i===4)onOpenCollectibles();}}><Ionicons name={(["person-outline","gift-outline","radio-outline","hardware-chip-outline","diamond-outline","settings-outline"] as const)[i]} size={21} color={C.cyan}/><Text style={s.drawerText}>{x}</Text><Ionicons name="chevron-back" size={17} color={C.muted}/></Pressable>)}<Pressable style={s.drawerItem} onPress={()=>{close();onSignOut();}}><Ionicons name="log-out-outline" size={21} color="#F87171"/><Text style={[s.drawerText,{color:"#F87171"}]}>تسجيل الخروج</Text></Pressable><Text style={s.drawerFooter}>EMP SPACE · YOUR DIGITAL UNIVERSE</Text></View></View>}
function SpaceShell(){const [tab,setTab]=useState<Tab>("Chats");const [drawer,setDrawer]=useState(false);const [profile,setProfile]=useState<{display_name:string;username:string;bio?:string}|null>(null);useEffect(()=>{let active=true;const loadProfile=async()=>{if(!supabase)return;const {data:{user}}=await supabase.auth.getUser();if(!user)return;const {data}=await supabase.from("profiles").select("display_name,username,bio").eq("id",user.id).maybeSingle();if(active&&data)setProfile(data);};void loadProfile();return()=>{active=false;};},[]);const signOut=async()=>{if(supabase)await supabase.auth.signOut();};return <SafeAreaView style={s.safe}><StatusBar barStyle="light-content" backgroundColor={C.bg}/><Header tab={tab} onMenu={()=>setDrawer(true)}/><View style={{flex:1}}>{tab==="Chats"?<ChatScreen/>:tab==="Feed"?<FeedScreen/>:tab==="Channels"?<ChannelsScreen/>:tab==="Collectibles"?<CollectiblesScreen/>:<AiScreen/>}</View><View style={s.tabBar}>{([{n:"Chats",label:"المحادثات",icon:"chatbubbles"},{n:"Feed",label:"الرئيسية",icon:"planet"},{n:"Channels",label:"القنوات",icon:"radio"},{n:"EMP AI",label:"EMP AI",icon:"sparkles"}] as const).map(t=><Pressable key={t.n} onPress={()=>setTab(t.n)} style={s.tab}><Ionicons name={t.icon as any} size={21} color={tab===t.n?C.cyan:C.muted}/><Text style={[s.tabLabel,tab===t.n&&{color:C.cyan}]}>{t.label}</Text>{tab===t.n&&<View style={s.activeLine}/>}</Pressable>)}</View>{drawer&&<Drawer close={()=>setDrawer(false)} profile={profile} onSignOut={signOut} onOpenCollectibles={()=>setTab("Collectibles")}/>}</SafeAreaView>}
const s=StyleSheet.create({safe:{flex:1,backgroundColor:C.bg},header:{height:66,paddingHorizontal:16,flexDirection:"row",alignItems:"center",borderBottomWidth:1,borderBottomColor:C.line},iconBtn:{width:42,height:42,alignItems:"center",justifyContent:"center"},headerTitle:{fontSize:17,fontWeight:"800",color:C.text},secure:{flexDirection:"row",alignItems:"center",gap:5,marginTop:3},dot:{width:5,height:5,borderRadius:4,backgroundColor:C.green},secureText:{fontSize:8,color:C.muted,letterSpacing:1.5,fontWeight:"700"},content:{padding:17,paddingBottom:30},sectionRow:{flexDirection:"row",justifyContent:"space-between",alignItems:"center",marginBottom:13},sectionTitle:{color:C.text,fontWeight:"800",fontSize:16},muted:{color:C.muted,fontSize:11},story:{alignItems:"center",marginRight:16,width:58},storyRing:{width:58,height:58,borderRadius:30,borderWidth:2,padding:3,alignItems:"center",justifyContent:"center"},storyName:{color:C.muted,fontSize:10,marginTop:6},chatRow:{flexDirection:"row",alignItems:"center",paddingVertical:13,borderBottomWidth:1,borderBottomColor:C.line,gap:12},chatInfo:{flex:1},chatTop:{flexDirection:"row",justifyContent:"space-between",alignItems:"center"},chatName:{fontSize:14,fontWeight:"800",color:C.text},time:{color:C.muted,fontSize:10},chatBottom:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",marginTop:5},lastMessage:{color:C.muted,fontSize:12,flex:1},unread:{backgroundColor:C.blue,minWidth:20,height:20,borderRadius:10,alignItems:"center",justifyContent:"center",paddingHorizontal:5},unreadText:{color:"#fff",fontSize:10,fontWeight:"800"},tabBar:{height:70,backgroundColor:C.panel,borderTopWidth:1,borderTopColor:C.line,flexDirection:"row",justifyContent:"space-around",alignItems:"center",paddingBottom:5},tab:{flex:1,alignItems:"center",justifyContent:"center",height:65,gap:4},tabLabel:{color:C.muted,fontSize:10,fontWeight:"600"},activeLine:{position:"absolute",top:0,width:24,height:2,backgroundColor:C.cyan,borderRadius:2},composer:{backgroundColor:C.panel,borderRadius:16,padding:13,flexDirection:"row",alignItems:"center",gap:12,marginBottom:16,borderWidth:1,borderColor:C.line},composerHint:{color:C.muted,flex:1,fontSize:13},post:{backgroundColor:C.panel,borderRadius:17,padding:15,marginBottom:14,borderWidth:1,borderColor:C.line},postHead:{flexDirection:"row",alignItems:"center",gap:10},postText:{color:C.text,fontSize:14,lineHeight:24,marginTop:16},actions:{flexDirection:"row",justifyContent:"space-between",borderTopWidth:1,borderTopColor:C.line,marginTop:15,paddingTop:13},action:{color:C.muted,fontSize:12},channel:{backgroundColor:C.panel,padding:14,borderRadius:15,borderWidth:1,borderColor:C.line,flexDirection:"row",alignItems:"center",gap:12,marginBottom:11},follow:{backgroundColor:"#1D4ED822",paddingHorizontal:13,paddingVertical:8,borderRadius:20},followText:{color:C.cyan,fontSize:11,fontWeight:"800"},aiHero:{alignItems:"center",paddingTop:38,paddingBottom:32},aiOrb:{width:92,height:92,borderRadius:30,alignItems:"center",justifyContent:"center",backgroundColor:C.purple,shadowColor:C.blue,shadowOpacity:.5,shadowRadius:25,elevation:12},aiTitle:{color:C.text,fontSize:27,fontWeight:"900",marginTop:18},aiSub:{color:C.cyan,fontSize:13,fontWeight:"700",marginTop:4},aiDescription:{color:C.muted,fontSize:12,textAlign:"center",lineHeight:21,marginTop:13,maxWidth:270},suggestions:{gap:10,marginTop:8},suggestion:{backgroundColor:C.panel,borderWidth:1,borderColor:C.line,padding:14,borderRadius:13,flexDirection:"row",justifyContent:"space-between"},suggestionText:{color:C.text,fontSize:12},aiInput:{marginTop:"auto",flexDirection:"row",alignItems:"center",backgroundColor:C.panel,borderWidth:1,borderColor:C.line,borderRadius:25,paddingLeft:16,paddingRight:6},input:{flex:1,color:C.text,height:48},send:{width:36,height:36,borderRadius:20,backgroundColor:C.blue,alignItems:"center",justifyContent:"center"},drawerWrap:{...StyleSheet.absoluteFillObject,flexDirection:"row"},scrim:{...StyleSheet.absoluteFillObject,backgroundColor:"#0009"},drawer:{width:"83%",maxWidth:340,height:"100%",backgroundColor:C.panel,borderRightWidth:1,borderRightColor:C.line,paddingBottom:20},drawerHero:{backgroundColor:"#172B4A",padding:20,paddingTop:38},brand:{flexDirection:"row",alignItems:"center",gap:10},brandMark:{width:36,height:36,borderRadius:12,backgroundColor:"#263D83",alignItems:"center",justifyContent:"center",overflow:"hidden"},brandE:{fontSize:27,fontWeight:"900",color:C.cyan},orbit:{position:"absolute",width:46,height:14,borderWidth:2,borderColor:C.purple,borderRadius:20,transform:[{rotate:"-28deg"}]},brandName:{color:C.text,fontWeight:"900",fontSize:16,letterSpacing:1},brandSub:{color:C.muted,fontSize:7,letterSpacing:1.5,marginTop:2},drawerName:{color:C.text,fontSize:16,fontWeight:"800",marginTop:10},balance:{color:C.cyan,fontSize:11,marginTop:12},drawerItem:{height:54,paddingHorizontal:19,flexDirection:"row",alignItems:"center",gap:14,borderBottomWidth:1,borderBottomColor:C.line},drawerText:{color:C.text,fontSize:13,flex:1,fontWeight:"600"},drawerFooter:{color:C.muted,fontSize:8,letterSpacing:1.2,textAlign:"center",marginTop:30}});

export default function App(){ return <AuthGate><SpaceShell /></AuthGate>; }
