import React, { createContext, useState, useContext, ReactNode } from 'react';
import { BetSlipSelection } from '../types';

interface BetSlipContextType {
  selections: BetSlipSelection[];
  addSelection: (selection: BetSlipSelection) => void;
  removeSelection: (eventId: string) => void;
  clearSelections: () => void;
  isEventSelected: (eventId: string) => boolean;
}

const BetSlipContext = createContext<BetSlipContextType | undefined>(undefined);

export const BetSlipProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [selections, setSelections] = useState<BetSlipSelection[]>([]);

  const addSelection = (selection: BetSlipSelection) => {
    setSelections((prev) => {
      // Check if this exact selection already exists (same event, market, and selection)
      const existingIndex = prev.findIndex(
        (s) => 
          s.eventId === selection.eventId && 
          s.marketType === selection.marketType && 
          s.selection === selection.selection
      );
      
      // If exact match exists, remove it (toggle off)
      if (existingIndex !== -1) {
        return prev.filter((_, index) => index !== existingIndex);
      }
      
      // Remove any other selection from the same event and add new one
      const filtered = prev.filter((s) => s.eventId !== selection.eventId);
      return [...filtered, selection];
    });
  };

  const removeSelection = (eventId: string) => {
    setSelections((prev) => prev.filter((s) => s.eventId !== eventId));
  };

  const clearSelections = () => {
    setSelections([]);
  };

  const isEventSelected = (eventId: string): boolean => {
    return selections.some((s) => s.eventId === eventId);
  };

  return (
    <BetSlipContext.Provider
      value={{
        selections,
        addSelection,
        removeSelection,
        clearSelections,
        isEventSelected,
      }}
    >
      {children}
    </BetSlipContext.Provider>
  );
};

export const useBetSlip = () => {
  const context = useContext(BetSlipContext);
  if (context === undefined) {
    throw new Error('useBetSlip must be used within a BetSlipProvider');
  }
  return context;
};



