import { siPostgresql, siRedis, siMongodb, siMysql, siSqlite, siApachecassandra, siElasticsearch, siNeo4j, siSupabase, siFirebase, siNodedotjs, siExpress, siNestjs, siDjango, siFastapi, siSpring, siGo, siRust, siDotnet, siReact, siNextdotjs, siVuedotjs, siAngular, siSvelte, siTailwindcss, siGooglecloud, siVercel, siCloudflare, siDocker, siKubernetes, siTerraform, siNginx, siApachekafka, siRabbitmq, siNatsdotio, siAuth0, siStripe, siGithub, siGitlab, siJenkins, siGrafana, siPrometheus, siDatadog, siSentry } from 'simple-icons';
const icons = { siPostgresql, siRedis, siMongodb, siMysql, siSqlite, siApachecassandra, siElasticsearch, siNeo4j, siSupabase, siFirebase, siNodedotjs, siExpress, siNestjs, siDjango, siFastapi, siSpring, siGo, siRust, siDotnet, siReact, siNextdotjs, siVuedotjs, siAngular, siSvelte, siTailwindcss, siGooglecloud, siVercel, siCloudflare, siDocker, siKubernetes, siTerraform, siNginx, siApachekafka, siRabbitmq, siNatsdotio, siAuth0, siStripe, siGithub, siGitlab, siJenkins, siGrafana, siPrometheus, siDatadog, siSentry };
import { Server, Monitor, Workflow, Network, User, Smartphone, Globe, Database, Zap, Cloud, Shield, Layers, Box, HardDrive, Cable } from 'lucide-react';

const groups = {
  Databases: [['postgres','PostgreSQL','siPostgresql'],['redis','Redis','siRedis'],['mongo','MongoDB','siMongodb'],['mysql','MySQL','siMysql'],['sqlite','SQLite','siSqlite'],['dynamodb','DynamoDB','siAmazondynamodb'],['cassandra','Cassandra','siApachecassandra'],['elastic','Elasticsearch','siElasticsearch'],['neo4j','Neo4j','siNeo4j'],['supabase','Supabase','siSupabase'],['firebase','Firebase','siFirebase']],
  Backend: [['nodejs','Node.js','siNodedotjs'],['express','Express','siExpress'],['nest','NestJS','siNestjs'],['django','Django','siDjango'],['fastapi','FastAPI','siFastapi'],['spring','Spring','siSpring'],['go','Go','siGo'],['rust','Rust','siRust'],['dotnet','.NET','siDotnet']],
  Frontend: [['react','React','siReact'],['nextjs','Next.js','siNextdotjs'],['vue','Vue','siVuedotjs'],['angular','Angular','siAngular'],['svelte','Svelte','siSvelte'],['tailwind','Tailwind CSS','siTailwindcss']],
  Cloud: [['aws','AWS','siAmazonwebservices'],['gcp','Google Cloud','siGooglecloud'],['azure','Azure','siMicrosoftazure'],['vercel','Vercel','siVercel'],['cloudflare','Cloudflare','siCloudflare'],['docker','Docker','siDocker'],['kubernetes','Kubernetes','siKubernetes'],['terraform','Terraform','siTerraform'],['nginx','Nginx','siNginx']],
  Messaging: [['kafka','Kafka','siApachekafka'],['rabbitmq','RabbitMQ','siRabbitmq'],['sqs','Amazon SQS','siAmazonsqs'],['nats','NATS','siNatsdotio']],
  Security: [['auth0','Auth0','siAuth0'],['stripe','Stripe','siStripe'],['oauth','OAuth','siOauth']],
  DevOps: [['github','GitHub','siGithub'],['gitlab','GitLab','siGitlab'],['jenkins','Jenkins','siJenkins'],['grafana','Grafana','siGrafana'],['prometheus','Prometheus','siPrometheus'],['datadog','Datadog','siDatadog'],['sentry','Sentry','siSentry']],
};
const generic = [['server','Server',Server],['worker','Worker',Server],['client','Client',Monitor],['api','API',Network],['queue','Queue',Workflow],['cache','Cache',HardDrive],['load-balancer','Load balancer',Layers],['cdn','CDN',Cloud],['user','User',User],['mobile','Mobile',Smartphone],['browser','Browser',Globe],['database','Database',Database],['function','Function',Zap],['auth','Authentication',Shield],['service','Service',Box],['network','Network',Cable]];
export const iconRegistry = [
  ...Object.entries(groups).flatMap(([category, entries])=>entries.map(([id,label,key])=>({id,label,category,path:icons[key]?.path,component:category==='Databases'?Database:category==='Messaging'?Workflow:category==='Security'?Shield:Cloud,keywords:[id,label,category]}))),
  ...generic.map(([id,label,component])=>({id,label,category:'Architecture',component,keywords:[id,label]})),
];
export function searchIcons(query='') {
  const words=query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return iconRegistry.filter(icon=>words.every(w=>icon.keywords.join(' ').toLowerCase().includes(w)));
}
export function getIcon(id) { return iconRegistry.find(icon=>icon.id===id); }
