import { createContext, useContext, type RefObject } from 'react';

/** Elemento de rolagem principal (usado pela virtualização das listas). */
export const ScrollContext = createContext<RefObject<HTMLDivElement> | null>(null);
export const useScrollEl = () => useContext(ScrollContext);
