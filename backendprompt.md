What we are trying to build is a platform where bussinesses can Create their own agent for resolving their company specific quieries, these agents will be able to answer questions asked by the users in the natural language and the agents will use the company specific data to answer the questions,  this company data can be in the form of files like pdf, txt, doc, xls. We are planning to have to types of channels, one is web chat interface and the other is phone call. and as the agent is not able to answer the question, it should be able to hand over the chat to a human agent. for the web chat interface, we will provide a widget that can be embedded in their website. so for that we are trying to create the entire backend , let me plan the backend properly . i am providing you the folder structure here . 
Backend/
  rag/
  auth/
  tickets/
  analytics/
  agent_builder/
    voice_agent/
    chat_agent/

all the rag realted things such as chunking splitting embeeding  and other usefull rag related things will be there in the rag folder , with porper files for better maintainance of the code . use object orirnted programming with classes and objects so that we can use the code in modular way in a diffrent  section like in the agent_builder section . 

Auth section is for authentication(sign in /sign up in the dashboard)


Tickets section is for creating tickets for the handoff agents , as agents are unablanswer the question it should be able to hand over the chat to a human agent , so for that we need to create tickets for the handoff agents .


Agent Builder is the main section of the backend where we will be able to create and manage the agents .
 There is two types of agents one is chat agent whwill be using the chat_agent folder and the other is voice agent which will be using the voice_agent folder . 

 for building the chat agent we will be using langgraph  for voice agent we will be using livekit .
 
In the analytics section we will be storing the analytics data of the agents , and will provide  a dashboard to the users to view the analytics data  

 





