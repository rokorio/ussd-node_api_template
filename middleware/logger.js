module.exports = (req, res, next) => {
  // basic request logger - you can extend or replace with winston
  req.requestTime = new Date();
  next();
};
