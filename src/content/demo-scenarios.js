const table = (id, name, x, y, rows, at) => ({ id, type: 'dbTable', position: { x, y }, data: { name, columns: rows.map(([name,type,pk,fk])=>({id:name,name,type,pk:!!pk,fk:!!fk})) }, at });
const icon = (id, label, x, y, at, technology) => ({id,type:'iconNode',position:{x,y},data:{label,technology},at});
const edge = (source,target,at,sourceHandle,targetHandle) => ({id:`${source}-${target}`,source,target,sourceHandle,targetHandle,type:'sketchEdge',at});
export const scenarios = [
  {
    title:'Food delivery platform', prompt:'Design a food delivery backend with users, restaurants, orders, and payments. Include PostgreSQL and Redis.',
    description:'A modular backend with a relational database and a fast caching layer.',
    sections:[['Data model','Users place orders with restaurants. Orders reference their user and restaurant.'],['Infrastructure','PostgreSQL stores transactions. Redis caches menus and tracks active orders.'],['Payment flow','Persist payment status before confirming an order.']],
    tools:['create_table users','create_table restaurants','create_table orders','create_table payments','connect_tables','add_icon Redis','write_document','auto_layout'],
    nodes:[table('users','users',0,0,[['id','uuid',1],['name','text'],['email','text']],4200),table('restaurants','restaurants',-12,205,[['id','uuid',1],['name','text'],['location','text']],5000),table('orders','orders',270,78,[['id','uuid',1],['user_id','uuid',0,1],['restaurant_id','uuid',0,1],['status','text']],5900),table('payments','payments',530,10,[['id','uuid',1],['order_id','uuid',0,1],['amount','decimal']],6900),icon('postgres','PostgreSQL',550,265,8000,'postgres'),icon('redis','Redis',300,305,8600,'redis')],
    edges:[edge('users','orders',7200,'col-id-r','col-user_id-l'),edge('restaurants','orders',7600,'col-id-r','col-restaurant_id-l'),edge('orders','payments',8000,'col-id-r','col-order_id-l'),edge('orders','redis',9200,'col-status-r','in'),edge('payments','postgres',9500,'col-amount-r','in')]
  },
  {
    title:'Event processing pipeline',prompt:'Map an event-driven service with an API gateway, Kafka, workers, MongoDB, and Redis. Document how failures are handled.',
    description:'An asynchronous architecture with durable events and independently scalable workers.',
    sections:[['Event ingestion','The API validates requests and publishes events to Kafka.'],['Processing','Workers consume events and store results in MongoDB. Redis caches responses.'],['Reliability','Retries use exponential backoff and idempotent writes.']],
    tools:['add_icon API gateway','add_icon Kafka','add_icon Worker','add_icon MongoDB','add_icon Redis','connect_nodes','write_document','auto_layout'],
    nodes:[icon('api','API gateway',0,125,4200,'api'),icon('kafka','Kafka',174,92,5000,'kafka'),icon('worker','Worker',350,145,6000,'worker'),icon('mongo','MongoDB',520,24,7200,'mongo'),icon('redis','Redis',520,230,8200,'redis'),icon('retry','Retry queue',368,330,9000,'queue')],
    edges:[edge('api','kafka',6000,'out','in'),edge('kafka','worker',6900,'out','in'),edge('worker','mongo',7900,'out','in'),edge('worker','redis',8700,'out','in'),edge('worker','retry',9500,'out','in')]
  },
  {
    title:'Subscription database',prompt:'Create a database schema for a subscription app. Show organizations, members, plans and subscriptions with foreign keys.',
    description:'A normalized schema that supports tenant ownership and subscription billing.',
    sections:[['Organizations','Each member belongs to an organization.'],['Billing model','A subscription links an organization to a plan.'],['Constraints','Use UUID primary keys and enforce foreign keys.']],
    tools:['create_table organizations','create_table members','create_table plans','create_table subscriptions','connect_tables','write_document','auto_layout'],
    nodes:[table('orgs','organizations',0,0,[['id','uuid',1],['name','text']],4200),table('members','members',275,-12,[['id','uuid',1],['org_id','uuid',0,1],['email','text']],5000),table('plans','plans',-8,192,[['id','uuid',1],['price','decimal']],6100),table('subs','subscriptions',300,205,[['id','uuid',1],['org_id','uuid',0,1],['plan_id','uuid',0,1]],7100)],
    edges:[edge('orgs','members',8000,'col-id-r','col-org_id-l'),edge('plans','subs',8500,'col-id-r','col-plan_id-l'),edge('orgs','subs',9100,'col-id-r','col-org_id-l')]
  }
];
export const DEMO_LENGTH = 15500;
