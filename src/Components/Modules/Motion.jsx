import { motion, useReducedMotion } from "motion/react";

const PageMotion = ({ children, className }) => {
  const shouldReduceMotion = useReducedMotion();

  return (
    <motion.main
      className={className}
      initial={shouldReduceMotion ? false : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: shouldReduceMotion ? 0 : 0.18, ease: "easeOut" }}
    >
      {children}
    </motion.main>
  );
};

export default PageMotion;
