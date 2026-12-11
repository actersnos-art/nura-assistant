import {calculate} from "@/lib/tools";
export const terminalHelp="/help · /mode chat|logic|create|translate · /source auto|server|browser · /model · /memory · /export · /clear · /lang ru|az|en · /calc 25*(4+2)";
export function parseCommand(line:string){const [command,...args]=line.trim().split(/\s+/);return {command,args:args.join(" ")};}
export function terminalCalc(expression:string){return calculate(expression)??"Invalid expression / неверное выражение";}
