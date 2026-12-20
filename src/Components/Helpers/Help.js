const convertData = (chart, type) => {
  if (chart && Array.isArray(chart[type])) {
    const convertedData = chart[type].map((item) => {
      return {
        date: item[0],
        data: item[0],
        [type]: item[1],
      };
    });
    return convertedData;
  }
  return [];
};
export { convertData };
