import { useEffect, useState, type ComponentType } from "react";
import { whenIdle } from "@/lib/defer";

/**
 * Charge le chatbot après le premier affichage, quand le navigateur est au repos.
 * Le bouton flottant est en position fixe : son arrivée ne décale rien.
 */
export function DeferredChatBot() {
  const [ChatBot, setChatBot] = useState<ComponentType | null>(null);

  useEffect(
    () =>
      whenIdle(() => {
        import("@/components/ChatBot")
          .then((m) => setChatBot(() => m.default))
          .catch(() => {
            // chargement impossible (réseau, ancienne version) : le site reste utilisable sans chatbot
          });
      }),
    [],
  );

  return ChatBot ? <ChatBot /> : null;
}

export default DeferredChatBot;
